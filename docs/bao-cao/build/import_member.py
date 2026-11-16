#!/usr/bin/env python3
"""Ghép phần của thành viên (file .docx) trở lại nguồn Markdown trong docs/bao-cao/src.

Dùng:
    python3 docs/bao-cao/build/import_member.py <file.docx> --member tien|tuan|nam [--dry-run]

Chỉ thay thân các mục có `<!-- owner: <member> -->` của người đó, khớp theo chữ tiêu đề.
Không dựng lại báo cáo. Chỉ dùng thư viện chuẩn. Quy trình: xem README.md cùng thư mục.
"""
from __future__ import annotations

import argparse
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict, deque
from dataclasses import dataclass, field
from pathlib import Path
from xml.etree import ElementTree as ET

import build_report as br

NS_W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS_A = br.NS_A
NS_REL = "http://schemas.openxmlformats.org/package/2006/relationships"

STYLE_HEADINGS = frozenset({"Heading1", "Heading2", "Heading3", "Tieudekhongso", "Tieudemuckhongso"})
STYLE_PARA = "Noidung"
STYLE_BULLET = "Gachdaudongcap1"
STYLE_TABLE_CAPTION = "Chuthichbang"
STYLE_FIGURE = "Hinh"
STYLE_FIGURE_CAPTION = "Caption"
STYLE_TABLE_TEXT = "Noidungbang"
CODE_FILL = "F2F2F2"
CODE_FONT = "Consolas"
HIGHLIGHT_YELLOW = "yellow"
DOCUMENT_PART = "word/document.xml"
RELS_PART = "word/_rels/document.xml.rels"
MEDIA_PREFIX = "word/media/"
HEADING_LINE_RE = re.compile(r"^(#{1,3})(!?)\s+(.*)$")
NUMBERING_RE = re.compile(r"^(?:chương\s+)?\d+(?:\.\d+)*[.:)]?\s+")
SNIPPET_LEN = 40

KIND_PARA, KIND_BULLET, KIND_TABLE, KIND_CODE, KIND_IMAGE = "para", "bullet", "table", "code", "image"


class ImportFailure(Exception):
    """Lỗi không thể tiếp tục: in thông báo, không ghi file nào."""


def w(tag: str) -> str:
    return f"{{{NS_W}}}{tag}"


# ----------------------------------------------------------------- docx -> markdown blocks

@dataclass
class PendingImage:
    data: bytes
    ext: str


@dataclass
class MdBlock:
    kind: str
    lines: list[str] = field(default_factory=list)
    image: PendingImage | None = None
    alt: str = ""


@dataclass
class DocSection:
    title: str | None
    blocks: list[MdBlock] = field(default_factory=list)


def read_docx(path: Path) -> tuple[ET.Element, dict[str, PendingImage]]:
    """Thân tài liệu và ảnh nhúng, khóa theo rId."""
    try:
        with zipfile.ZipFile(path) as z:
            body = ET.fromstring(z.read(DOCUMENT_PART)).find(w("body"))
            rels = ET.fromstring(z.read(RELS_PART))
            images = {}
            for rel in rels.iter(f"{{{NS_REL}}}Relationship"):
                name = media_part_name(rel.get("Target", ""))
                if name.startswith(MEDIA_PREFIX) and name in z.namelist():
                    images[rel.get("Id", "")] = PendingImage(z.read(name), Path(name).suffix.lower())
    except (OSError, zipfile.BadZipFile, KeyError, ET.ParseError) as err:
        raise ImportFailure(f"Không đọc được file docx {path}: {err}") from err
    if body is None:
        raise ImportFailure(f"File docx {path} không có thân tài liệu (w:body).")
    return body, images


def media_part_name(target: str) -> str:
    target = target.lstrip("/")
    return target if target.startswith("word/") else f"word/{target}"


def para_style(p: ET.Element) -> str:
    style = p.find(f"{w('pPr')}/{w('pStyle')}")
    return style.get(w("val"), "") if style is not None else ""


def run_text(r: ET.Element) -> str:
    out = []
    for child in r:
        if child.tag == w("t"):
            out.append(child.text or "")
        elif child.tag == w("tab") or (child.tag == w("br") and child.get(w("type")) != "page"):
            out.append(" ")
    return "".join(out)


def flag_on(rpr: ET.Element | None, tag: str) -> bool:
    el = None if rpr is None else rpr.find(w(tag))
    return el is not None and el.get(w("val"), "1") not in ("0", "false")


def run_flags(r: ET.Element, keep_bold: bool) -> tuple[bool, bool, bool, bool]:
    """(đậm, nghiêng, mã, tô vàng)"""
    rpr = r.find(w("rPr"))
    fonts = None if rpr is None else rpr.find(w("rFonts"))
    highlight = None if rpr is None else rpr.find(w("highlight"))
    return (
        keep_bold and flag_on(rpr, "b"),
        flag_on(rpr, "i"),
        fonts is not None and fonts.get(w("ascii")) == CODE_FONT,
        highlight is not None and highlight.get(w("val")) == HIGHLIGHT_YELLOW,
    )


def wrap_markup(flags: tuple[bool, bool, bool, bool], text: str) -> str:
    bold, italic, code, highlight = flags
    core = text.strip()
    if highlight or not core:
        return text
    lead, trail = text[: len(text) - len(text.lstrip())], text[len(text.rstrip()):]
    if code:
        core = f"`{core}`"
    if italic:
        core = f"*{core}*"
    if bold:
        core = f"**{core}**"
    return lead + core + trail


def inline_md(p: ET.Element, keep_bold: bool = True) -> str:
    """Các run của đoạn thành chữ Markdown: gộp run cùng định dạng rồi bọc ** * `."""
    segments: list[list] = []
    for r in p.iter(w("r")):
        text = run_text(r)
        if not text:
            continue
        flags = run_flags(r, keep_bold)
        if segments and segments[-1][0] == flags:
            segments[-1][1] += text
        else:
            segments.append([flags, text])
    return " ".join("".join(wrap_markup(f, t) for f, t in segments).split())


def plain_text(p: ET.Element) -> str:
    return " ".join("".join(run_text(r) for r in p.iter(w("r"))).split())


def has_drawing(p: ET.Element) -> bool:
    return p.find(f".//{w('drawing')}") is not None


def is_code_para(p: ET.Element) -> bool:
    shd = p.find(f"{w('pPr')}/{w('shd')}")
    return not para_style(p) and shd is not None and shd.get(w("fill")) == CODE_FILL


def code_line(p: ET.Element) -> str:
    return "".join(run_text(r) for r in p.iter(w("r")))


def table_block(tbl: ET.Element) -> MdBlock:
    rows = []
    for ri, tr in enumerate(tbl.iter(w("tr"))):
        cells = [" ".join(t for t in (inline_md(p, keep_bold=ri > 0) for p in tc.iter(w("p"))) if t)
                 for tc in tr.findall(w("tc"))]
        rows.append(cells)
    lines = ["| " + " | ".join(row) + " |" for row in rows]
    lines.insert(1, "|" + "---|" * len(rows[0]))
    return MdBlock(KIND_TABLE, lines)


class BodyConverter:
    def __init__(self, body: ET.Element, images: dict[str, PendingImage], warnings: list[str]) -> None:
        self.children = [c for c in body if c.tag in (w("p"), w("tbl"))]
        self.images = images
        self.warnings = warnings
        self.sections = [DocSection(None)]
        self.pos = 0

    def convert(self) -> list[DocSection]:
        while self.pos < len(self.children):
            el = self.children[self.pos]
            self.pos += 1
            if el.tag == w("tbl"):
                self.add(table_block(el))
            else:
                self.convert_paragraph(el)
        return self.sections

    def add(self, block: MdBlock) -> None:
        self.sections[-1].blocks.append(block)

    def convert_paragraph(self, p: ET.Element) -> None:
        style = para_style(p)
        if is_code_para(p):
            self.add(MdBlock(KIND_CODE, ["```", *self.take_code(p), "```"]))
        elif style in STYLE_HEADINGS:
            self.sections.append(DocSection(plain_text(p)))
        elif has_drawing(p):
            self.convert_figure(p)
        elif not plain_text(p):
            return
        elif style == STYLE_BULLET:
            self.add(MdBlock(KIND_BULLET, [f"- {inline_md(p)}"]))
        else:
            if style not in (STYLE_PARA, STYLE_TABLE_CAPTION):
                self.warn_style(style, p)
            self.add(MdBlock(KIND_PARA, [inline_md(p)]))

    def take_code(self, first: ET.Element) -> list[str]:
        lines = [code_line(first)]
        while self.pos < len(self.children) and self.children[self.pos].tag == w("p") \
                and is_code_para(self.children[self.pos]):
            lines.append(code_line(self.children[self.pos]))
            self.pos += 1
        return lines

    def convert_figure(self, p: ET.Element) -> None:
        blip = p.find(f".//{{{NS_A}}}blip")
        image = self.images.get(blip.get(f"{{{NS_R}}}embed", "")) if blip is not None else None
        caption = self.take_figure_caption()
        match = br.CAPTION_RE.match(caption)
        if image is None or not match or match.group(1) != "Hình":
            self.warnings.append(f"{self.where()}: ảnh thiếu dữ liệu hoặc caption dạng 'Hình x.y: tên', bỏ qua ảnh.")
            return
        self.add(MdBlock(KIND_IMAGE, image=image, alt=caption))

    def take_figure_caption(self) -> str:
        if self.pos < len(self.children):
            nxt = self.children[self.pos]
            if nxt.tag == w("p") and para_style(nxt) == STYLE_FIGURE_CAPTION:
                self.pos += 1
                return inline_md(nxt)
        return ""

    def warn_style(self, style: str, p: ET.Element) -> None:
        shown = style or "Normal"
        self.warnings.append(
            f'{self.where()}: kiểu "{shown}" không nhận ra, coi là đoạn văn: "{plain_text(p)[:SNIPPET_LEN]}"')

    def where(self) -> str:
        return f'mục "{self.sections[-1].title or "(trước tiêu đề đầu tiên)"}"'


# ----------------------------------------------------------------- images

class ImageStore:
    """Đặt tên và lưu ảnh nhập vào; dùng lại file cũ nếu nội dung trùng từng byte."""

    def __init__(self, member: str, diagrams_dir: Path, src_dir: Path) -> None:
        self.member = member
        self.diagrams_dir = diagrams_dir
        self.src_dir = src_dir
        self.pending: dict[str, bytes] = {}

    def name_for(self, image: PendingImage, preferred: list[str]) -> str:
        for name in preferred:
            if self.read_existing(name) == image.data:
                return name
        for name, data in self.pending.items():
            if data == image.data:
                return name
        for path in sorted(self.diagrams_dir.glob("*")) if self.diagrams_dir.is_dir() else []:
            if path.is_file() and path.stat().st_size == len(image.data) and path.read_bytes() == image.data:
                return path.name
        return self.new_name(image)

    def read_existing(self, name: str) -> bytes | None:
        for base in (self.diagrams_dir, self.src_dir):
            if (base / name).is_file():
                return (base / name).read_bytes()
        return None

    def new_name(self, image: PendingImage) -> str:
        n = 1
        while True:
            name = f"{self.member}-{n}{image.ext}"
            if name not in self.pending and not (self.diagrams_dir / name).exists():
                self.pending[name] = image.data
                return name
            n += 1


# ----------------------------------------------------------------- sources

@dataclass
class SrcSection:
    path: Path
    start: int  # dòng đầu của mục, gồm cả dòng owner nếu có
    head: int   # dòng tiêu đề
    end: int    # hết mục (không tính)
    title: str
    owner: str


def heading_line_indexes(lines: list[str]) -> list[int]:
    found, in_fence, in_comment = [], False, False
    for idx, line in enumerate(lines):
        s = line.strip()
        if in_comment:
            in_comment = "-->" not in s
        elif s.startswith("```"):
            in_fence = not in_fence
        elif in_fence:
            continue
        elif s.startswith("<!--"):
            in_comment = "-->" not in s
        elif HEADING_LINE_RE.match(s):
            found.append(idx)
    return found


def section_start(lines: list[str], head: int) -> int:
    j = head - 1
    while j >= 0 and not lines[j].strip():
        j -= 1
    return j if j >= 0 and br.OWNER_RE.match(lines[j].strip()) else head


def split_sections(path: Path, lines: list[str]) -> list[SrcSection]:
    heads = heading_line_indexes(lines)
    parsed = [b for b in br.parse_md("\n".join(lines), path.name.startswith("00-")) if b.kind == "heading"]
    if len(heads) != len(parsed):
        raise ImportFailure(f"{path.name}: không xác định được vị trí các tiêu đề.")
    starts = [section_start(lines, h) for h in heads]
    ends = starts[1:] + [len(lines)]
    return [SrcSection(path, s, h, e, b.text, b.owner) for s, h, e, b in zip(starts, heads, ends, parsed)]


def title_key(title: str) -> str:
    text = unicodedata.normalize("NFC", title).replace("*", "").replace("`", "")
    text = " ".join(text.casefold().split())
    return NUMBERING_RE.sub("", text)


def body_signature(text: str) -> tuple:
    """Nội dung đã chuẩn hóa: bỏ khác biệt xuống dòng, khoảng trắng và dòng phân cách bảng."""
    return tuple((b.kind, b.text, tuple(map(tuple, b.rows)), b.caption, b.path)
                 for b in br.parse_md(text, False))


# ----------------------------------------------------------------- import

@dataclass
class SectionChange:
    title: str
    file: str
    before: int
    after: int
    changed: bool


@dataclass
class ImportResult:
    changes: list[SectionChange] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    files: dict[Path, str] = field(default_factory=dict)
    images: dict[Path, bytes] = field(default_factory=dict)

    @property
    def changed(self) -> bool:
        return any(c.changed for c in self.changes)


def match_sections(doc: list[DocSection], all_src: list[SrcSection], member: str,
                   warnings: list[str]) -> list[tuple[DocSection, SrcSection]]:
    owned: dict[str, deque[SrcSection]] = defaultdict(deque)
    for s in all_src:
        if s.owner == member:
            owned[title_key(s.title)].append(s)
    known = {title_key(s.title) for s in all_src}
    pairs, unmatched = [], []
    for sec in doc:
        key = title_key(sec.title)
        if owned[key]:
            pairs.append((sec, owned[key].popleft()))
        elif sec.blocks and key in known:
            warnings.append(f'mục "{sec.title}" không thuộc {br.MEMBERS[member]}, bỏ qua.')
        elif sec.blocks:
            unmatched.append(sec.title)
    if unmatched:
        raise ImportFailure(unmatched_message(unmatched, owned, member))
    for left in (s for q in owned.values() for s in q):
        warnings.append(f'mục "{left.title}" của {br.MEMBERS[member]} không có trong file, giữ nguyên.')
    return pairs


def unmatched_message(unmatched: list[str], owned: dict[str, deque[SrcSection]], member: str) -> str:
    expected = [s.title for q in owned.values() for s in q]
    return (
        "Dừng: tiêu đề trong file không khớp mục nào trong nguồn (có thể đã bị đổi tên hoặc thêm mới), "
        "chưa ghi gì:\n" + "\n".join(f"  - {t}" for t in unmatched) + "\n"
        f"Các mục của {br.MEMBERS[member]} trong nguồn chưa khớp:\n" + "\n".join(f"  - {t}" for t in expected) + "\n"
        "Cách xử lý: đặt lại đúng tên tiêu đề trong file rồi chạy lại.")


def count_text_lines(lines: list[str]) -> int:
    return sum(1 for ln in lines if ln.strip())


def render_body(blocks: list[MdBlock], images: ImageStore, old_body: str) -> list[str]:
    preferred = [b.path for b in br.parse_md(old_body, False) if b.kind == "image"]
    lines: list[str] = []
    prev: MdBlock | None = None
    for block in blocks:
        if block.image is not None:
            block.lines = [f"![{block.alt}]({images.name_for(block.image, preferred)})"]
        if prev is not None and not (prev.kind == block.kind == KIND_BULLET):
            lines.append("")
        lines += block.lines
        prev = block
    return lines


def apply_sections(path: Path, lines: list[str], pairs: list[tuple[DocSection, SrcSection]],
                   images: ImageStore, result: ImportResult) -> list[str]:
    """Thay thân các mục của file này, từ cuối lên đầu để chỉ số dòng không lệch."""
    out = list(lines)
    changes: list[SectionChange] = []
    for doc, src in sorted(pairs, key=lambda p: p[1].head, reverse=True):
        old = lines[src.head + 1: src.end]
        new = render_body(doc.blocks, images, "\n".join(old))
        changed = body_signature("\n".join(old)) != body_signature("\n".join(new))
        if changed and not new and count_text_lines(old):
            result.warnings.append(f'mục "{src.title}" trống trong file, nội dung nguồn sẽ bị xóa.')
        changes.append(SectionChange(src.title, path.name, count_text_lines(old),
                                            count_text_lines(new), changed))
        if changed:
            out[src.head + 1: src.end] = ["", *new, ""] if new else [""]
    result.changes.extend(reversed(changes))
    return out


def doc_sections(docx: Path, warnings: list[str]) -> list[DocSection]:
    body, images = read_docx(docx)
    sections = BodyConverter(body, images, warnings).convert()
    if sections[0].blocks:
        warnings.append("có nội dung trước tiêu đề đầu tiên, bỏ qua.")
    rest = sections[1:]
    if rest and (rest[0].title or "").startswith(br.INSTRUCTION_TITLE_PREFIX):
        rest = rest[1:]
    return rest


def import_member(docx: Path, member: str, src_dir: Path, diagrams_dir: Path) -> ImportResult:
    """Tính kết quả nhập, không ghi file nào."""
    result = ImportResult()
    sections = doc_sections(docx, result.warnings)
    src_files = sorted(src_dir.glob("*.md"))
    if not src_files:
        raise ImportFailure(f"Không có nguồn .md trong {src_dir}.")
    texts = {p: p.read_text(encoding="utf-8").split("\n") for p in src_files}
    per_file = {p: split_sections(p, lines) for p, lines in texts.items()}
    pairs = match_sections(sections, [s for secs in per_file.values() for s in secs], member, result.warnings)
    images = ImageStore(member, diagrams_dir, src_dir)
    for path, lines in texts.items():
        mine = [(d, s) for d, s in pairs if s.path == path]
        new_lines = apply_sections(path, lines, mine, images, result)
        if new_lines != lines:
            result.files[path] = "\n".join(new_lines)
    result.images = {diagrams_dir / name: data for name, data in images.pending.items()}
    return result


def write_result(result: ImportResult) -> None:
    for path, data in result.images.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    for path, text in result.files.items():
        path.write_text(text, encoding="utf-8")


def print_summary(result: ImportResult, dry_run: bool) -> None:
    for c in result.changes:
        mark = "đổi" if c.changed else "giữ"
        print(f"  [{mark}] {c.file}: {c.title}: {c.before} dòng -> {c.after} dòng")
    for path in result.images:
        print(f"  ảnh mới: {path.name}")
    if not result.changed:
        print("Không có thay đổi.")
    if dry_run:
        print("(dry-run: chưa ghi file nào)")
    for warning in result.warnings:
        print(f"cảnh báo: {warning}", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("docx", type=Path, help="file .docx của thành viên")
    ap.add_argument("--member", required=True, choices=["tien", "tuan", "nam"])
    ap.add_argument("--dry-run", action="store_true", help="chỉ in tóm tắt, không ghi file")
    ap.add_argument("--src-dir", type=Path, default=br.SRC)
    ap.add_argument("--diagrams-dir", type=Path, default=br.DIAGRAMS)
    args = ap.parse_args(argv)
    try:
        result = import_member(args.docx, args.member, args.src_dir, args.diagrams_dir)
    except ImportFailure as err:
        print(str(err), file=sys.stderr)
        return 2
    print_summary(result, args.dry_run)
    if not args.dry_run:
        write_result(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
