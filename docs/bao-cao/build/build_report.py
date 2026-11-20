#!/usr/bin/env python3
"""Dựng báo cáo Word từ khung định dạng khóa luận và nguồn Markdown đơn giản.

Dùng:
    python3 docs/bao-cao/build/build_report.py                # bản tổng
    python3 docs/bao-cao/build/build_report.py --member tien  # file khung riêng
    python3 docs/bao-cao/build/build_report.py --all          # bản tổng + 3 file riêng

Chỉ dùng thư viện chuẩn. Cú pháp nguồn: xem README.md cùng thư mục.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import struct
import sys
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from xml.sax.saxutils import escape

REPO = Path(__file__).resolve().parents[3]
BAOCAO = REPO / "docs" / "bao-cao"
SRC = BAOCAO / "src"
DIAGRAMS = BAOCAO / "diagrams"
TEMPLATE = REPO / "CNTT-KLCN175_PhungTheBao_KhoaLuan.docx"
FULL_OUT = BAOCAO / "IoT_GiamSatTuRackMayChu_BaoCao.docx"
MEMBER_DIR = BAOCAO / "phan-viec"
FULL_NAME = FULL_OUT.name
MEMBER_SUBDIR = MEMBER_DIR.name
HASH_FILE = BAOCAO / "build" / ".build-hashes.json"
# Mốc thời gian cố định cho zip và core.xml: build lại không đổi byte.
FIXED_DATE_TIME = (1980, 1, 1, 0, 0, 0)
FIXED_ISO_TIME = "1980-01-01T00:00:00Z"
ZIP_FILE_ATTR = 0o644 << 16

MEMBERS = {"tri": "Trí", "tien": "Tiến", "tuan": "Tuấn", "nam": "Nam"}
FILE_SUFFIX = {"tien": "Tien", "tuan": "Tuan", "nam": "Nam"}
DEFAULT_OWNER = "tri"

LINE_OLD, LINE_NEW = 'w:line="312"', 'w:line="360"'
TEXT_WIDTH_DXA = 8503  # 11906 - 1985 - 1418
TABLE_WIDTH_DXA = 8504
EMU_PER_DXA = 635
# Ước lượng độ rộng chữ trong bảng (Times New Roman cỡ bảng) để chia cột.
CHAR_WIDTH_DXA = 135
CELL_PADDING_DXA = 270
MAX_TOKEN_CHARS = 12  # đủ cho số kiểu 158.794.020; từ dài hơn (URL, đường dẫn) được phép bị bẻ
OVERFLOW_STEP_DXA = 10
EMU_PER_PX = 9525  # 96 dpi
MAX_IMG_HEIGHT_EMU = 17 * 360000  # 17 cm
TOP_LEVEL_TEMPLATE_FRONT_SECT = 137  # đoạn chứa sectPr hết phần front matter
COVER_RANGE = range(0, 42)  # hai trang bìa của mẫu (bìa chính + bìa phụ)
COVER_COPY_OFFSET = 21
MEMBER_NUM_BASE = 100
INSTRUCTION_TITLE_PREFIX = "Hướng dẫn viết phần của"

NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main"
NS_PIC = "http://schemas.openxmlformats.org/drawingml/2006/picture"
REL_IMAGE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"

PLACEHOLDER_RE = re.compile(r"\[(?:điền sau|Tiến viết|Tuấn viết|Nam viết|Trí viết)[^\]]*\]")
INLINE_RE = re.compile(
    r"(?P<ph>\[(?:điền sau|Tiến viết|Tuấn viết|Nam viết|Trí viết)[^\]]*\])"
    r"|\*\*(?P<b>.+?)\*\*"
    r"|(?<![\w*])\*(?P<i>[^*\s][^*]*?)\*(?![\w*])"
    r"|`(?P<c>[^`]+)`"
)
CAPTION_RE = re.compile(r"^(Hình|Bảng)\s+([A-Z0-9]+)\.(\d+):\s*(.+)$")
IMAGE_RE = re.compile(r"^!\[([^\]]*)\]\(([^)]+)\)\s*$")
OWNER_RE = re.compile(r"^<!--\s*owner:\s*(\w+)\s*-->\s*$")


# ----------------------------------------------------------------- model

@dataclass
class Block:
    kind: str  # heading, para, bullet, table, image, directive
    owner: str = DEFAULT_OWNER
    level: int = 0  # heading: 1-3 numbered, 0 = unnumbered title, -1 = unnumbered sub-title
    text: str = ""
    rows: list[list[str]] = field(default_factory=list)
    caption: tuple[str, str, int, str] | None = None  # (Hình|Bảng, prefix, seq, name)
    path: str = ""
    data: dict[str, object] = field(default_factory=dict)
    front: bool = False
    # filled by number pass
    number: str = ""
    toc_id: int = 0


def parse_sources(files: list[Path]) -> list[Block]:
    blocks: list[Block] = []
    for f in files:
        blocks.extend(parse_md(f.read_text(encoding="utf-8"), f.name.startswith("00-")))
    return blocks


def parse_md(text: str, front: bool) -> list[Block]:
    lines = text.splitlines()
    blocks: list[Block] = []
    stack: list[tuple[int, str]] = []  # (level, owner)
    pending_owner: str | None = None
    para: list[str] = []
    i = 0

    def cur_owner() -> str:
        return stack[-1][1] if stack else DEFAULT_OWNER

    def flush() -> None:
        if para:
            blocks.append(Block("para", cur_owner(), text=" ".join(s.strip() for s in para), front=front))
            para.clear()

    while i < len(lines):
        line = lines[i].rstrip()
        stripped = line.strip()
        if stripped.startswith("```"):
            flush()
            i += 1
            code_lines: list[str] = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i].rstrip())
                i += 1
            blocks.append(Block("code", cur_owner(), text="\n".join(code_lines), front=front))
            i += 1
            continue
        m = OWNER_RE.match(stripped)
        if m:
            flush()
            owner = m.group(1).lower()
            if owner not in MEMBERS:
                raise SystemExit(f"owner không hợp lệ: {owner}")
            pending_owner = owner
            i += 1
            continue
        if stripped.startswith("<!--"):
            while "-->" not in lines[i]:
                i += 1
            i += 1
            continue
        if not stripped:
            flush()
            i += 1
            continue
        hm = re.match(r"^(#{1,3})(!?)\s+(.*)$", stripped)
        if hm:
            flush()
            hashes, bang, title = hm.groups()
            level = len(hashes)
            if bang:
                level = 0 if level == 1 else -1
                depth = 1 if level == 0 else 2
            else:
                depth = level
            while stack and stack[-1][0] >= depth:
                stack.pop()
            owner = pending_owner or (stack[-1][1] if stack else DEFAULT_OWNER)
            pending_owner = None
            stack.append((depth, owner))
            blocks.append(Block("heading", owner, level=level, text=title.strip(), front=front))
            i += 1
            continue
        if stripped.startswith(":::"):
            flush()
            name = stripped[3:].strip()
            if name == "cover":
                data: dict[str, object] = {"students": []}
                i += 1
                while lines[i].strip() != ":::":
                    key, _, val = lines[i].partition(":")
                    key, val = key.strip(), val.strip()
                    if key == "student":
                        mssv, nm, cls = [p.strip() for p in val.split("|")]
                        data["students"].append((mssv, nm, cls))  # type: ignore[union-attr]
                    elif key:
                        data[key] = val
                    i += 1
                blocks.append(Block("directive", cur_owner(), text="cover", data=data, front=front))
            else:
                blocks.append(Block("directive", cur_owner(), text=name, front=front))
            i += 1
            continue
        im = IMAGE_RE.match(stripped)
        if im:
            flush()
            cm = CAPTION_RE.match(im.group(1).strip())
            if not cm or cm.group(1) != "Hình":
                raise SystemExit(f"alt ảnh phải dạng 'Hình x.y: tên': {stripped}")
            blocks.append(Block("image", cur_owner(), path=im.group(2).strip(),
                                caption=("Hình", cm.group(2), int(cm.group(3)), cm.group(4)), front=front))
            i += 1
            continue
        if stripped.startswith("|"):
            flush()
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            blk = Block("table", cur_owner(), rows=rows, front=front)
            prev = blocks[-1] if blocks else None
            if prev and prev.kind == "para" and CAPTION_RE.match(prev.text) and prev.text.startswith("Bảng"):
                cm = CAPTION_RE.match(prev.text)
                blk.caption = ("Bảng", cm.group(2), int(cm.group(3)), cm.group(4))  # type: ignore[union-attr]
                blocks.pop()
            blocks.append(blk)
            continue
        if stripped.startswith("- "):
            flush()
            blocks.append(Block("bullet", cur_owner(), text=stripped[2:].strip(), front=front))
            i += 1
            continue
        para.append(stripped)
        i += 1
    flush()
    return blocks


# ----------------------------------------------------------------- xml helpers

def esc(s: str) -> str:
    return escape(s)


def run(text: str, base: str = "", b: bool = False, i: bool = False, code: bool = False, hl: bool = False) -> str:
    if not text:
        return ""
    base_clean = re.sub(r"<w:(b|bCs|i|iCs)/>", "", base)
    has_b = b or "<w:b/>" in base
    has_i = i or "<w:i/>" in base
    rpr = ""
    if code:
        rpr += '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>'
    if has_b:
        rpr += "<w:b/><w:bCs/>"
    if has_i:
        rpr += "<w:i/><w:iCs/>"
    rpr += base_clean
    if code and "<w:sz " not in base_clean:
        rpr += '<w:sz w:val="22"/><w:szCs w:val="22"/>'
    if hl:
        rpr += '<w:highlight w:val="yellow"/>'
    rpr_xml = f"<w:rPr>{rpr}</w:rPr>" if rpr else ""
    return f'<w:r>{rpr_xml}<w:t xml:space="preserve">{esc(text)}</w:t></w:r>'


def inline(text: str, base: str = "", b: bool = False, i: bool = False) -> str:
    out, pos = [], 0
    for m in INLINE_RE.finditer(text):
        out.append(run(text[pos:m.start()], base, b, i))
        if m.group("ph"):
            out.append(run(m.group("ph"), base, b, i, hl=True))
        elif m.group("b") is not None:
            out.append(inline(m.group("b"), base, True, i))
        elif m.group("i") is not None:
            out.append(inline(m.group("i"), base, b, True))
        else:
            out.append(run(m.group("c"), base, b, i, code=True))
        pos = m.end()
    out.append(run(text[pos:], base, b, i))
    return "".join(out)


def code_xml(text: str) -> str:
    """Khối mã: Courier New 10, giãn dòng đơn, nền xám nhạt, giữ nguyên khoảng trắng đầu dòng."""
    ppr = ('<w:keepLines/><w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>'
           '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/>')
    rpr = ('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>'
           '<w:sz w:val="20"/><w:szCs w:val="20"/>')
    lines = text.split("\n")
    out = []
    for k, ln in enumerate(lines):
        keep = "<w:keepNext/>" if k < len(lines) - 1 else ""
        run_xml = f'<w:r><w:rPr>{rpr}</w:rPr><w:t xml:space="preserve">{esc(ln)}</w:t></w:r>' if ln else ""
        out.append(f"<w:p><w:pPr>{keep}{ppr}</w:pPr>{run_xml}</w:p>")
    out.append(para("Noidungbang", "", '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>'))
    return "".join(out)


def para(style: str | None, content: str, ppr_extra: str = "") -> str:
    ppr = (f'<w:pStyle w:val="{style}"/>' if style else "") + ppr_extra
    ppr_xml = f"<w:pPr>{ppr}</w:pPr>" if ppr else ""
    return f"<w:p>{ppr_xml}{content}</w:p>"


class Ids:
    def __init__(self) -> None:
        self.bookmark = 100
        self.docpr = 5000

    def next_bookmark(self) -> int:
        self.bookmark += 1
        return self.bookmark

    def next_docpr(self) -> int:
        self.docpr += 1
        return self.docpr


def with_bookmark(ids: Ids, toc_id: int, content: str) -> str:
    bid = ids.next_bookmark()
    name = f"_Toc9{toc_id:06d}"
    return f'<w:bookmarkStart w:id="{bid}" w:name="{name}"/>{content}<w:bookmarkEnd w:id="{bid}"/>'


# ----------------------------------------------------------------- numbering pass

def number_blocks(blocks: list[Block]) -> None:
    ch = h2 = h3 = 0
    toc = 0
    for b in blocks:
        if b.kind != "heading":
            continue
        toc += 1
        b.toc_id = toc
        if b.level == 1:
            ch, h2, h3 = ch + 1, 0, 0
            b.number = f"{ch}"
        elif b.level == 2:
            h2, h3 = h2 + 1, 0
            b.number = f"{ch}.{h2}"
        elif b.level == 3:
            h3 += 1
            b.number = f"{ch}.{h2}.{h3}"
    # caption bookmarks continue the same counter
    for b in blocks:
        if b.caption:
            toc += 1
            b.toc_id = toc


def check_captions(blocks: list[Block]) -> list[str]:
    warns: list[str] = []
    ch = 0
    seq = {"Hình": 0, "Bảng": 0}
    for b in blocks:
        if b.kind == "heading" and b.level == 1:
            ch += 1
            seq = {"Hình": 0, "Bảng": 0}
        if b.caption and ch:
            label, prefix, n, name = b.caption
            seq[label] += 1
            if prefix != str(ch) or n != seq[label]:
                warns.append(f"{label} {prefix}.{n} nên là {label} {ch}.{seq[label]} ({name})")
    return warns


# ----------------------------------------------------------------- renderers

def caption_xml(ids: Ids, b: Block, style: str) -> str:
    label, prefix, n, name = b.caption  # type: ignore[misc]
    body = (
        f'<w:r><w:t>{label} {prefix}.</w:t></w:r>'
        f'<w:fldSimple w:instr=" SEQ {label} \\* ARABIC \\r {n} "><w:r><w:rPr><w:noProof/></w:rPr><w:t>{n}</w:t></w:r></w:fldSimple>'
        f'<w:r><w:t xml:space="preserve">: </w:t></w:r>{inline(name)}'
    )
    return para(style, with_bookmark(ids, b.toc_id, body))


def image_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", data[16:24])
    if data[:2] == b"\xff\xd8":
        pos = 2
        while pos < len(data):
            if data[pos] != 0xFF:
                pos += 1
                continue
            marker = data[pos + 1]
            if marker in (0xC0, 0xC1, 0xC2):
                h, w = struct.unpack(">HH", data[pos + 5:pos + 9])
                return w, h
            pos += 2 + struct.unpack(">H", data[pos + 2:pos + 4])[0]
    raise SystemExit(f"không đọc được kích thước ảnh: {path}")


def resolve_image(rel: str) -> Path:
    for base in (DIAGRAMS, SRC, REPO):
        p = (base / rel)
        if p.is_file():
            return p
    raise SystemExit(f"không thấy ảnh: {rel} (tìm trong diagrams/, src/)")


class Media:
    def __init__(self) -> None:
        self.files: list[tuple[str, str, Path]] = []  # (rId, zip name, source)

    def add(self, src: Path) -> str:
        n = len(self.files) + 1
        rid = f"rIdImg{n}"
        self.files.append((rid, f"word/media/report_img{n}{src.suffix.lower()}", src))
        return rid


def image_xml(ids: Ids, media: Media, b: Block) -> str:
    src = resolve_image(b.path)
    wpx, hpx = image_size(src)
    cx, cy = wpx * EMU_PER_PX, hpx * EMU_PER_PX
    max_w = TEXT_WIDTH_DXA * EMU_PER_DXA
    if cx >= max_w * 0.5:
        scale = max_w / cx
        cx, cy = int(cx * scale), int(cy * scale)
    if cy > MAX_IMG_HEIGHT_EMU:
        scale = MAX_IMG_HEIGHT_EMU / cy
        cx, cy = int(cx * scale), int(cy * scale)
    rid = media.add(src)
    did = ids.next_docpr()
    alt = esc(b.caption[3]) if b.caption else ""
    drawing = (
        f'<w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">'
        f'<wp:extent cx="{cx}" cy="{cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>'
        f'<wp:docPr id="{did}" name="Hinh {did}" descr="{alt}"/>'
        f'<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="{NS_A}" noChangeAspect="1"/></wp:cNvGraphicFramePr>'
        f'<a:graphic xmlns:a="{NS_A}"><a:graphicData uri="{NS_PIC}"><pic:pic xmlns:pic="{NS_PIC}">'
        f'<pic:nvPicPr><pic:cNvPr id="{did}" name="{esc(src.name)}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr>'
        f'<pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'
        f'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>'
        f'</wp:inline></w:drawing></w:r>'
    )
    return para("Hinh", drawing) + caption_xml(ids, b, "Caption")


def cell_text(cell: str) -> str:
    """Chữ hiển thị của ô: bỏ dấu đánh dấu đậm, nghiêng, mã."""
    return re.sub(r"\*\*|`", "", cell)


def longest_token_len(cells: list[str]) -> int:
    return max((len(t) for c in cells for t in cell_text(c).split()), default=0)


def mean_text_len(cells: list[str]) -> float:
    return sum(len(cell_text(c)) for c in cells) / len(cells) if cells else 0.0


def fit_floors(floors: list[int], total: int) -> list[int]:
    """Nếu tổng độ rộng tối thiểu vượt `total`, hạ trần của các cột rộng nhất
    trước để cột ngắn (STT, SL, số) giữ đủ chỗ."""
    ceiling = max(floors)
    while sum(min(f, ceiling) for f in floors) > total and ceiling > OVERFLOW_STEP_DXA:
        ceiling -= OVERFLOW_STEP_DXA
    return [min(f, ceiling) for f in floors]


def column_widths(rows: list[list[str]], total: int) -> list[int]:
    """Chia `total` dxa cho các cột: mỗi cột tối thiểu đủ chỗ cho từ dài nhất
    (không bị bẻ giữa số hay từ), phần dư chia theo độ dài trung bình của ô."""
    ncol = max(len(r) for r in rows)
    columns = [[r[c] if c < len(r) else "" for r in rows] for c in range(ncol)]
    floors = [
        min(longest_token_len(col), MAX_TOKEN_CHARS) * CHAR_WIDTH_DXA + CELL_PADDING_DXA for col in columns
    ]
    floors = fit_floors(floors, total)
    spare = total - sum(floors)
    weights = [max(mean_text_len(col), 1.0) for col in columns]
    widths = [f + int(spare * w / sum(weights)) for f, w in zip(floors, weights)]
    widths[-1] += total - sum(widths)
    return widths


def table_xml(b: Block, ids: Ids) -> str:
    rows = b.rows
    ncol = max(len(r) for r in rows)
    widths = column_widths(rows, TABLE_WIDTH_DXA)
    out = [
        '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/>'
        f'<w:tblW w:w="{TABLE_WIDTH_DXA}" w:type="dxa"/><w:tblLayout w:type="fixed"/>'
        '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>'
        "</w:tblPr><w:tblGrid>" + "".join(f'<w:gridCol w:w="{w}"/>' for w in widths) + "</w:tblGrid>"
    ]
    for ri, row in enumerate(rows):
        head = ri == 0
        out.append("<w:tr><w:trPr><w:cantSplit/>" + ("<w:tblHeader/>" if head else "") + "</w:trPr>")
        for c in range(ncol):
            txt = row[c] if c < len(row) else ""
            shd = '<w:shd w:val="clear" w:color="auto" w:fill="D9D9D9"/>' if head else ""
            jc = '<w:jc w:val="center"/>' if head else ""
            out.append(
                f'<w:tc><w:tcPr><w:tcW w:w="{widths[c]}" w:type="dxa"/>{shd}<w:vAlign w:val="center"/></w:tcPr>'
                + para("Noidungbang", inline(txt, b=head), jc) + "</w:tc>"
            )
        out.append("</w:tr>")
    out.append("</w:tbl>")
    return "".join(out)


def heading_xml(ids: Ids, b: Block, num_id: int | None = None) -> str:
    style = {1: "Heading1", 2: "Heading2", 3: "Heading3", 0: "Tieudekhongso", -1: "Tieudemuckhongso"}[b.level]
    extra = ""
    if num_id is not None and b.level in (1, 2, 3):
        extra = f'<w:numPr><w:ilvl w:val="{b.level - 1}"/><w:numId w:val="{num_id}"/></w:numPr>'
    return para(style, with_bookmark(ids, b.toc_id, inline(b.text)), extra)


def toc_entry_text(b: Block) -> str:
    if b.level == 1:
        return f"CHƯƠNG {b.number}: {b.text.upper()}"
    if b.level == 2:
        return f"{b.number}. {b.text.upper()}"
    if b.level == 3:
        return f"{b.number}. {b.text}"
    return b.text.upper()


def field_entries(instr: str, entries: list[tuple[str, int, str]]) -> str:
    """entries: (text, bookmark toc_id, style). Cached result, Word updates on F9."""
    if not entries:
        return para("TableofFigures",
                    f'<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> {instr} </w:instrText></w:r>'
                    '<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>[Chưa có mục nào. Nhấn F9 để cập nhật.]</w:t></w:r>'
                    '<w:r><w:fldChar w:fldCharType="end"/></w:r>')
    out = []
    for k, (text, tid, style) in enumerate(entries):
        lead = ""
        if k == 0:
            lead = (f'<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> {instr} </w:instrText></w:r>'
                    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>')
        anchor = f"_Toc9{tid:06d}"
        link = (
            f'<w:hyperlink w:anchor="{anchor}" w:history="1"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/><w:noProof/></w:rPr>'
            f'<w:t xml:space="preserve">{esc(text)}</w:t></w:r><w:r><w:rPr><w:noProof/><w:webHidden/></w:rPr><w:tab/></w:r>'
            f'<w:r><w:rPr><w:noProof/><w:webHidden/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>'
            f'<w:r><w:rPr><w:noProof/><w:webHidden/></w:rPr><w:instrText xml:space="preserve"> PAGEREF {anchor} \\h </w:instrText></w:r>'
            f'<w:r><w:rPr><w:noProof/><w:webHidden/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r>'
            f'<w:r><w:rPr><w:noProof/><w:webHidden/></w:rPr><w:t></w:t></w:r>'
            f'<w:r><w:rPr><w:noProof/><w:webHidden/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:hyperlink>'
        )
        out.append(para(style, lead + link))
    out.append(para("TableofFigures", '<w:r><w:fldChar w:fldCharType="end"/></w:r>'))
    return "".join(out)


def toc_xml(blocks: list[Block]) -> str:
    entries = []
    for b in blocks:
        if b.kind == "heading" and b.level in (0, 1, 2, 3, -1):
            style = {0: "TOC1", 1: "TOC1", 2: "TOC2", 3: "TOC3", -1: "TOC2"}[b.level]
            entries.append((toc_entry_text(b), b.toc_id, style))
    inner = field_entries('TOC \\z \\o "1-3" \\u \\h', entries)
    return ('<w:sdt><w:sdtPr><w:id w:val="1318690264"/><w:docPartObj><w:docPartGallery w:val="Table of Contents"/>'
            f'<w:docPartUnique/></w:docPartObj></w:sdtPr><w:sdtContent>{inner}</w:sdtContent></w:sdt>')


def caption_list_xml(blocks: list[Block], label: str) -> str:
    entries = [(f"{label} {b.caption[1]}.{b.caption[2]}: {strip_markup(b.caption[3])}", b.toc_id, "TableofFigures")
               for b in blocks if b.caption and b.caption[0] == label]
    return field_entries(f'TOC \\c "{label}" \\h', entries)


def strip_markup(s: str) -> str:
    return re.sub(r"\*\*|`", "", s)


# ----------------------------------------------------------------- cover

def paragraph_pieces(item: str) -> tuple[str, str, str]:
    """(ppr xml, base rPr of the first run, trailing page-break run)"""
    ppr = re.search(r"<w:pPr>.*?</w:pPr>", item, re.S)
    rpr = re.search(r"<w:r(?: [^>]*)?><w:rPr>(.*?)</w:rPr><w:t", item, re.S)
    tail = '<w:r><w:br w:type="page"/></w:r>' if 'w:br w:type="page"' in item else ""
    return (ppr.group(0) if ppr else ""), (rpr.group(1) if rpr else ""), tail


def with_text(item: str, text: str) -> str:
    ppr, base, tail = paragraph_pieces(item)
    return f"<w:p>{ppr}{inline(text, base)}{tail}</w:p>"


def cover_xml(items: list[str], d: dict[str, object]) -> str:
    place = str(d["place"])
    date_line = f"{place.upper()}, {d['date']}"
    students = d["students"]  # type: ignore[assignment]
    out = []
    for copy in (0, COVER_COPY_OFFSET):
        def it(k: int) -> str:
            return items[k + copy]
        out.extend(it(k) for k in range(6))
        out.append(with_text(it(6), str(d["subtitle"])))
        out.append(it(7))
        out.append(with_text(it(8), str(d["title"])))
        out.append(it(9))
        out.append(with_text(it(10), f"Học phần: {d['course']}"))
        out.append(it(11))
        out.append(it(12))
        out.append(with_text(it(13), str(d["advisor"])))
        out.append(it(14))
        out.append(it(15))
        for n, (mssv, name, cls) in enumerate(students, 1):  # type: ignore[misc]
            mssv_t = mssv or "[điền sau: MSSV]"
            cls_t = cls or "[điền sau: lớp]"
            out.append(with_text(it(16), f"{n}. {mssv_t} – {name} – {cls_t}"))
        out.append(it(19))
        out.append(with_text(it(20), date_line))
    return "".join(out)


def sign_xml(d: dict[str, object]) -> str:
    students = d["students"]  # type: ignore[assignment]
    n = len(students)  # type: ignore[arg-type]
    w = TABLE_WIDTH_DXA // n
    widths = [w] * n
    widths[-1] += TABLE_WIDTH_DXA - w * n
    date = f"{d['place']}, {d['date']}"
    out = [
        para("Noidung", run(date), '<w:ind w:firstLine="0"/><w:jc w:val="right"/>'),
        para("Noidung", run("Nhóm sinh viên thực hiện", b=True), '<w:keepNext/><w:spacing w:before="240" w:after="60"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>'),
        f'<w:tbl><w:tblPr><w:tblW w:w="{TABLE_WIDTH_DXA}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr>'
        "<w:tblGrid>" + "".join(f'<w:gridCol w:w="{x}"/>' for x in widths) + "</w:tblGrid>"
        '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="1304"/></w:trPr>'
        + "".join(f'<w:tc><w:tcPr><w:tcW w:w="{x}" w:type="dxa"/><w:vAlign w:val="bottom"/></w:tcPr>'
                  + para("Noidungbang", "", '<w:keepNext/><w:jc w:val="center"/>') + "</w:tc>" for x in widths)
        + "</w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr>"
        + "".join(f'<w:tc><w:tcPr><w:tcW w:w="{x}" w:type="dxa"/></w:tcPr>'
                  + para("Noidungbang", run(s[1], b=True), '<w:jc w:val="center"/>') + "</w:tc>"
                  for x, s in zip(widths, students))  # type: ignore[arg-type]
        + "</w:tr></w:tbl>",
        para("Noidung", ""),
    ]
    return "".join(out)


# ----------------------------------------------------------------- member instruction block

def instruction_xml(ids: Ids, member: str) -> str:
    name = MEMBERS[member]
    ph = f"[{name} viết]"
    h = Block("heading", level=0, text=f"{INSTRUCTION_TITLE_PREFIX} {name}", toc_id=0)
    parts = [para("Tieudekhongso", inline(h.text))]
    parts.append(para("Noidung", inline(
        "Đây là file khung riêng cho phần của bạn trong báo cáo bài tập lớn môn Internet of Things. "
        "Trí giữ bản tổng và sẽ ghép phần của bạn vào đó.")))
    bullets = [
        f"Viết phần của bạn ngay trong file này, ở các mục có ghi chú {ph} tô vàng. Xóa ghi chú khi đã viết xong.",
        "Giữ nguyên style có sẵn: Noi dung cho đoạn văn, Gach dau dong cap 1 cho gạch đầu dòng, Noi dung bang cho chữ trong bảng, "
        "Chu thich bang cho tên bảng đặt phía trên bảng, Hinh và caption cho hình và tên hình đặt phía dưới.",
        "Không đổi tên, số thứ tự hay cấp của các tiêu đề. Mục nào không có ghi chú của bạn thì để trống, người khác sẽ viết.",
        "Chưa có số liệu thì ghi [điền sau: nội dung cần điền] và tô vàng. Không bịa số liệu.",
        "Xưng nhóm, câu ngắn, mỗi câu một ý. Không dùng dấu gạch dài, hạn chế dấu chấm phẩy. Thuật ngữ tiếng Anh giữ nguyên lần đầu kèm giải thích.",
        "Viết xong thì gửi lại file này cho Trí. Không gửi bản đã sửa tiêu đề hoặc đổi định dạng.",
    ]
    parts += [para("Gachdaudongcap1", inline(t)) for t in bullets]
    return "".join(parts)


# ----------------------------------------------------------------- body assembly

def render_blocks(blocks: list[Block], all_blocks: list[Block], ids: Ids, media: Media, items: list[str],
                  member: str | None, numids: dict[int, int]) -> str:
    out: list[str] = []
    for b in blocks:
        if b.kind == "heading":
            num_id = numids.get(b.toc_id) if member else None
            out.append(heading_xml(ids, b, num_id))
            continue
        if b.kind == "para":
            out.append(para("Noidung", inline(b.text)))
        elif b.kind == "bullet":
            out.append(para("Gachdaudongcap1", inline(b.text)))
        elif b.kind == "code":
            out.append(code_xml(b.text))
        elif b.kind == "table":
            if b.caption:
                out.append(caption_xml(ids, b, "Chuthichbang"))
            out.append(table_xml(b, ids))
            out.append(para("Noidungbang", "", '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>'))
        elif b.kind == "image":
            out.append(image_xml(ids, media, b))
        elif b.kind == "directive":
            if b.text == "toc":
                out.append(toc_xml(all_blocks))
            elif b.text == "lof":
                out.append(caption_list_xml(all_blocks, "Hình"))
            elif b.text == "lot":
                out.append(caption_list_xml(all_blocks, "Bảng"))
            elif b.text == "cover":
                out.append(cover_xml(items, b.data))
            elif b.text == "sign":
                cover = next(x for x in all_blocks if x.kind == "directive" and x.text == "cover")
                out.append(sign_xml(cover.data))
            else:
                raise SystemExit(f"directive không hỗ trợ: {b.text}")
    return "".join(out)


def heading_num(b: Block, num_id: int) -> str:
    """Danh sách đánh số riêng cho một tiêu đề, bắt đầu đúng số của nó trong bản tổng."""
    overrides = "".join(
        f'<w:lvlOverride w:ilvl="{lvl}"><w:startOverride w:val="{int(n)}"/></w:lvlOverride>'
        for lvl, n in enumerate(b.number.split(".")))
    return f'<w:num w:numId="{num_id}"><w:abstractNumId w:val="1"/>{overrides}</w:num>'


def heading_depth(b: Block) -> int:
    return {1: 1, 2: 2, 3: 3, 0: 1, -1: 2}[b.level]


def select_member(blocks: list[Block], member: str) -> list[Block]:
    """Mục của người đó, cộng các tiêu đề cha để giữ cấu trúc và số thứ tự."""
    body = [b for b in blocks if not b.front]
    keep = [b.owner == member for b in body]
    for idx in range(len(body)):
        if not (keep[idx] and body[idx].owner == member):
            continue
        bound = heading_depth(body[idx]) if body[idx].kind == "heading" else 99
        for j in range(idx - 1, -1, -1):
            if body[j].kind == "heading" and heading_depth(body[j]) < bound:
                keep[j] = True
                bound = heading_depth(body[j])
                if bound == 1:
                    break
    return [b for idx, b in enumerate(body) if keep[idx]]


# ----------------------------------------------------------------- package

def split_top_level(body: str) -> list[str]:
    items, depth, start, cur = [], 0, 0, None
    pat = re.compile(r"<(/?)w:(p|tbl|sdt|sectPr)\b[^>]*?(/?)>")
    for m in pat.finditer(body):
        close, tag, selfc = m.groups()
        if not close and not selfc:
            if depth == 0:
                start, cur = m.start(), tag
            if tag == cur:
                depth += 1
        elif close and tag == cur:
            depth -= 1
            if depth == 0:
                items.append(body[start:m.end()])
        elif selfc and depth == 0:
            items.append(m.group(0))
    return items


def build(member: str | None, template: Path) -> tuple[bytes, list[str]]:
    files = sorted(SRC.glob("*.md"))
    if not files:
        raise SystemExit(f"không có nguồn trong {SRC}")
    blocks = parse_sources(files)
    number_blocks(blocks)
    warns = check_captions(blocks)

    with zipfile.ZipFile(template) as z:
        names = z.namelist()
        parts = {n: z.read(n) for n in names}
    doc = parts["word/document.xml"].decode("utf-8")
    root_open = doc[: doc.index("<w:body>") + len("<w:body>")]
    body = doc[doc.index("<w:body>") + 8: doc.index("</w:body>")]
    items = split_top_level(body)
    final_sect = items[-1]
    front_sect = items[TOP_LEVEL_TEMPLATE_FRONT_SECT]
    assert final_sect.startswith("<w:sectPr") and "w:sectPr" in front_sect

    ids = Ids()
    media = Media()
    numids: dict[int, int] = {}
    if member:
        sel = select_member(blocks, member)
        for b in sel:
            if b.kind == "heading" and b.level in (1, 2, 3):
                numids[b.toc_id] = MEMBER_NUM_BASE + b.toc_id
        body_xml = instruction_xml(ids, member) + render_blocks(sel, blocks, ids, media, items, member, numids) + final_sect
    else:
        front = [b for b in blocks if b.front]
        rest = [b for b in blocks if not b.front]
        body_xml = (render_blocks(front, blocks, ids, media, items, None, numids)
                    + front_sect + render_blocks(rest, blocks, ids, media, items, None, numids) + final_sect)
    new_doc = root_open + body_xml + "</w:body></w:document>"

    # styles: giãn dòng 1,5 (bảng giữ 1,3 cho gọn)
    styles = parts["word/styles.xml"].decode("utf-8")
    styles = apply_line_spacing(styles)
    parts["word/styles.xml"] = styles.encode("utf-8")

    parts["word/document.xml"] = new_doc.encode("utf-8")
    rels = parts["word/_rels/document.xml.rels"].decode("utf-8")
    keep_rel = "" if member else logo_relationship(rels, items)
    keep_target = re.search(r'Target="([^"]+)"', keep_rel)
    keep_media = f"word/{keep_target.group(1)}" if keep_target else None
    for n in [n for n in names if n.startswith("word/media/") and n != keep_media]:
        del parts[n]

    # rels: bỏ ảnh cũ, thêm ảnh mới
    rels = re.sub(r'<Relationship [^>]*Type="[^"]*/image"[^>]*/>', "", rels)
    extra = keep_rel + "".join(f'<Relationship Id="{rid}" Type="{REL_IMAGE}" Target="{name[len("word/"):]}"/>'
                    for rid, name, _ in media.files)
    parts["word/_rels/document.xml.rels"] = rels.replace("</Relationships>", extra + "</Relationships>").encode("utf-8")

    # content types: thêm jpg nếu cần
    ct = parts["[Content_Types].xml"].decode("utf-8")
    if any(n.endswith(".jpg") for _, n, _ in media.files) and 'Extension="jpg"' not in ct:
        ct = ct.replace('<Default Extension="png"', '<Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png"')
    parts["[Content_Types].xml"] = ct.encode("utf-8")

    # settings: cập nhật field khi mở (bản tổng có mục lục)
    if not member:
        st = parts["word/settings.xml"].decode("utf-8")
        if "<w:updateFields" not in st:
            st = st.replace("<w:hdrShapeDefaults", '<w:updateFields w:val="true"/><w:hdrShapeDefaults', 1)
        parts["word/settings.xml"] = st.encode("utf-8")

    # numbering: số chương cho file riêng
    if member:
        nb = parts["word/numbering.xml"].decode("utf-8")
        nums = "".join(heading_num(b, numids[b.toc_id]) for b in sel if b.toc_id in numids)
        parts["word/numbering.xml"] = nb.replace("</w:numbering>", nums + "</w:numbering>").encode("utf-8")

    parts["docProps/core.xml"] = core_props(parts["docProps/core.xml"].decode("utf-8")).encode("utf-8")
    parts["docProps/app.xml"] = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
        "<Application>Microsoft Office Word</Application></Properties>").encode("utf-8")

    order = [n for n in names if n in parts]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for n in order:
            write_entry(z, n, parts[n])
        for _, name, src in media.files:
            write_entry(z, name, src.read_bytes())
    return buf.getvalue(), warns


def write_entry(z: zipfile.ZipFile, name: str, data: bytes) -> None:
    info = zipfile.ZipInfo(name, FIXED_DATE_TIME)
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = ZIP_FILE_ATTR
    z.writestr(info, data)


def logo_relationship(rels: str, items: list[str]) -> str:
    """Quan hệ ảnh của logo trên trang bìa mẫu (ảnh duy nhất còn dùng)."""
    used = set(re.findall(r'r:embed="(\w+)"', "".join(items[k] for k in COVER_RANGE)))
    found = [m.group(0) for m in re.finditer(r'<Relationship [^>]*Type="[^"]*/image"[^>]*/>', rels)
             if re.search(r'Id="(\w+)"', m.group(0)).group(1) in used]
    return "".join(found)


def apply_line_spacing(styles: str) -> str:
    def fix(m: re.Match[str]) -> str:
        s = m.group(0)
        if 'w:styleId="Noidungbang"' in s:
            return s
        return s.replace(LINE_OLD, LINE_NEW)
    return re.sub(r"<w:style [^>]*>.*?</w:style>", fix, styles, flags=re.S)


def core_props(core: str) -> str:
    core = re.sub(r"<dc:title>.*?</dc:title>",
                  "<dc:title>Hệ thống giám sát và điều khiển môi trường tủ rack máy chủ dựa trên ESP32, MQTT và điện toán đám mây</dc:title>", core, flags=re.S)
    core = re.sub(r"<dc:creator>.*?</dc:creator>", "<dc:creator>Nhóm IoT</dc:creator>", core)
    core = re.sub(r"<cp:lastModifiedBy>.*?</cp:lastModifiedBy>", "<cp:lastModifiedBy>Nhóm IoT</cp:lastModifiedBy>", core)
    core = re.sub(r"(<dcterms:created[^>]*>).*?(</dcterms:created>)", rf"\g<1>{FIXED_ISO_TIME}\g<2>", core)
    core = re.sub(r"(<dcterms:modified[^>]*>).*?(</dcterms:modified>)", rf"\g<1>{FIXED_ISO_TIME}\g<2>", core)
    return core


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def hash_key(path: Path) -> str:
    return path.relative_to(REPO).as_posix() if path.is_relative_to(REPO) else path.as_posix()


def load_hashes(hash_file: Path) -> dict[str, str]:
    if not hash_file.is_file():
        return {}
    return json.loads(hash_file.read_text(encoding="utf-8"))


def save_hashes(hash_file: Path, hashes: dict[str, str]) -> None:
    hash_file.parent.mkdir(parents=True, exist_ok=True)
    hash_file.write_text(json.dumps(hashes, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def is_modified_outside(path: Path, fresh: bytes, hashes: dict[str, str]) -> bool:
    """File đã có mà khác hash đã ghi (hoặc chưa có hash và khác bản dựng mới)."""
    if not path.is_file():
        return False
    current = sha256(path.read_bytes())
    return current != hashes.get(hash_key(path), sha256(fresh))


def blocked_message(blocked: list[Path]) -> str:
    names = "\n".join(f"  - {hash_key(p)}" for p in blocked)
    return (
        "Dừng: các file sau đã bị sửa ngoài script dựng (hoặc chưa có hash và khác bản dựng mới), "
        "chưa ghi file nào:\n" + names + "\n"
        "Cách xử lý: nhập nội dung đã sửa vào nguồn bằng import_member.py rồi dựng lại; "
        "hoặc chạy lại với --force để ghi đè (mất phần sửa trong file)."
    )


def make_jobs(args: argparse.Namespace) -> list[tuple[str | None, Path]]:
    full_dir = args.out_dir or BAOCAO
    member_dir = full_dir / MEMBER_SUBDIR
    members = [(m, member_dir / f"IoT_BaoCao_{FILE_SUFFIX[m]}.docx") for m in FILE_SUFFIX]
    if args.all:
        return [(None, full_dir / FULL_NAME)] + members
    if args.member:
        return [(args.member, args.out or member_dir / f"IoT_BaoCao_{FILE_SUFFIX[args.member]}.docx")]
    return [(None, args.out or full_dir / FULL_NAME)]


def run_jobs(jobs: list[tuple[str | None, Path]], template: Path, hash_file: Path, force: bool) -> int:
    built = [(path, *build(member, template)) for member, path in jobs]
    hashes = load_hashes(hash_file)
    blocked = [path for path, data, _ in built if not force and is_modified_outside(path, data, hashes)]
    if blocked:
        print(blocked_message(blocked), file=sys.stderr)
        return 2
    for path, data, warns in built:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        hashes[hash_key(path)] = sha256(data)
        print(f"ghi {hash_key(path)}")
        for w in warns:
            print(f"  cảnh báo số thứ tự: {w}", file=sys.stderr)
    save_hashes(hash_file, hashes)
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--member", choices=["tien", "tuan", "nam"], help="sinh file khung riêng cho một thành viên")
    ap.add_argument("--all", action="store_true", help="sinh bản tổng và 3 file riêng")
    ap.add_argument("--force", action="store_true", help="ghi đè cả file đã bị sửa ngoài script, làm mới hash")
    ap.add_argument("--template", type=Path, default=TEMPLATE)
    ap.add_argument("--out", type=Path, help="đường dẫn file ra (mặc định theo cấu trúc docs/bao-cao)")
    ap.add_argument("--out-dir", type=Path, help="thư mục gốc thay cho docs/bao-cao (dùng cho test)")
    ap.add_argument("--hash-file", type=Path, default=HASH_FILE, help="file lưu sha256 các bản đã dựng")
    args = ap.parse_args(argv)
    if not args.template.is_file():
        print(f"không thấy file mẫu: {args.template}", file=sys.stderr)
        return 1
    return run_jobs(make_jobs(args), args.template, args.hash_file, args.force)


if __name__ == "__main__":
    sys.exit(main())
