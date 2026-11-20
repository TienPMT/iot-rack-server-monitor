"""Test nhập file phần việc về nguồn Markdown (mọi thứ ghi vào thư mục tạm)."""
import contextlib
import importlib.util
import io
import re
import shutil
import struct
import sys
import tempfile
import unittest
import zipfile
import zlib
from pathlib import Path
from unittest import mock

BUILD_DIR = Path(__file__).resolve().parents[1]
MEMBERS = ("tien", "tuan", "nam")
OWNER_RE = re.compile(r"^<!--\s*owner:\s*(\w+)\s*-->\s*$", re.M)
RICH_SECTION = """

- Gạch đầu dòng có **đậm**, *nghiêng* và `mã`.
- Gạch thứ hai.

Đoạn có [điền sau: số liệu] tô vàng và `rack01/telemetry`.

Bảng 9.1: Bảng thử

| Cột A | Cột B |
|---|---|
| `x` | **y** |

```
dòng một
  dòng hai thụt vào

dòng sau dòng trống
```
"""


def load(name: str):
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, BUILD_DIR / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


build_report = load("build_report")
import_member = load("import_member")


def tiny_png(seed: int) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))
    raw = b"\x00" + bytes([seed, 0, 0])
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


class ImportTestCase(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.src = self.tmp / "src"
        self.diagrams = self.tmp / "diagrams"
        shutil.copytree(build_report.SRC, self.src)
        shutil.copytree(build_report.DIAGRAMS, self.diagrams)

    def build_member_docx(self, member: str, name: str = "") -> Path:
        with mock.patch.object(build_report, "SRC", self.src), mock.patch.object(build_report, "DIAGRAMS", self.diagrams):
            data, _ = build_report.build(member, build_report.TEMPLATE)
        path = self.tmp / f"{name or member}.docx"
        path.write_bytes(data)
        return path

    def run_import(self, docx: Path, member: str):
        return import_member.import_member(docx, member, self.src, self.diagrams)

    def run_main(self, docx: Path, member: str, *extra: str) -> tuple[int, str, str]:
        argv = [str(docx), "--member", member, "--src-dir", str(self.src), "--diagrams-dir", str(self.diagrams), *extra]
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = import_member.main(argv)
        return code, out.getvalue(), err.getvalue()

    def snapshot(self) -> dict[str, bytes]:
        return {p.relative_to(self.tmp).as_posix(): p.read_bytes()
                for base in (self.src, self.diagrams) for p in base.rglob("*") if p.is_file()}

    def edit_docx(self, docx: Path, edit) -> Path:
        """edit(document_xml, rels_xml) -> (document_xml, rels_xml, extra_files)."""
        with zipfile.ZipFile(docx) as z:
            parts = {n: z.read(n) for n in z.namelist()}
        doc, rels, extra = edit(parts["word/document.xml"].decode("utf-8"),
                                parts["word/_rels/document.xml.rels"].decode("utf-8"))
        parts["word/document.xml"] = doc.encode("utf-8")
        parts["word/_rels/document.xml.rels"] = rels.encode("utf-8")
        parts.update(extra)
        out = docx.with_name(docx.stem + "-edited.docx")
        with zipfile.ZipFile(out, "w") as z:
            for n, data in parts.items():
                z.writestr(n, data)
        return out

    def add_rich_section_to_tien(self) -> None:
        path = self.src / "01-gioi-thieu.md"
        text = path.read_text(encoding="utf-8")
        target = "## Mục tiêu và phạm vi\n"
        self.assertIn(target, text)
        body_start = text.index(target) + len(target)
        path.write_text(text[:body_start] + RICH_SECTION + text[body_start:], encoding="utf-8")

    def first_body_paragraph(self, doc: str) -> re.Match:
        tail_start = doc.index('w:val="Heading')
        pattern = re.compile(r'<w:pStyle w:val="Noidung"/></w:pPr><w:r><w:t xml:space="preserve">([^<]{20,})</w:t>')
        match = pattern.search(doc, tail_start)
        self.assertIsNotNone(match)
        return match


class RoundTripTest(ImportTestCase):
    def test_real_sources_round_trip_unchanged_for_each_member(self) -> None:
        before = self.snapshot()
        for member in MEMBERS:
            with self.subTest(member=member):
                result = self.run_import(self.build_member_docx(member), member)
                self.assertFalse(result.changed)
                self.assertEqual(result.files, {})
        self.assertEqual(before, self.snapshot())

    def test_rich_content_round_trips_without_change(self) -> None:
        self.add_rich_section_to_tien()
        result = self.run_import(self.build_member_docx("tien"), "tien")
        self.assertFalse(result.changed, [c for c in result.changes if c.changed])

    def test_rich_content_is_rebuilt_from_docx_when_source_is_emptied(self) -> None:
        self.add_rich_section_to_tien()
        docx = self.build_member_docx("tien")
        shutil.copytree(build_report.SRC, self.tmp / "clean")
        result = import_member.import_member(docx, "tien", self.tmp / "clean", self.diagrams)
        text = result.files[self.tmp / "clean" / "01-gioi-thieu.md"]
        for expected in ("- Gạch đầu dòng có **đậm**, *nghiêng* và `mã`.\n- Gạch thứ hai.",
                         "Bảng 9.1: Bảng thử\n\n| Cột A | Cột B |\n|---|---|\n| `x` | **y** |",
                         "```\ndòng một\n  dòng hai thụt vào\n\ndòng sau dòng trống\n```",
                         "[điền sau: số liệu]"):
            self.assertIn(expected, text)


class EditTest(ImportTestCase):
    def test_edited_paragraph_changes_only_its_section(self) -> None:
        docx = self.build_member_docx("tien")
        edited = self.edit_docx(docx, lambda d, r: (
            d.replace(self.first_body_paragraph(d).group(1), "Câu đã sửa bởi thành viên.", 1), r, {}))
        before = self.snapshot()
        result = self.run_import(edited, "tien")
        self.assertEqual(sum(c.changed for c in result.changes), 1)
        import_member.write_result(result)
        changed_files = [k for k, v in self.snapshot().items() if before[k] != v]
        self.assertEqual(len(changed_files), 1)
        self.assertIn("Câu đã sửa bởi thành viên.", (self.tmp / changed_files[0]).read_text(encoding="utf-8"))

    def test_sections_of_other_owners_are_never_touched(self) -> None:
        before = self.snapshot()
        result = self.run_import(self.build_member_docx("tuan"), "tien")
        self.assertFalse(result.changed)
        self.assertTrue(any("không thuộc" in w for w in result.warnings))
        self.assertEqual(before, self.snapshot())

    def test_owner_marker_and_heading_lines_are_kept(self) -> None:
        docx = self.build_member_docx("tien")
        edited = self.edit_docx(docx, lambda d, r: (
            d.replace(self.first_body_paragraph(d).group(1), "Câu mới.", 1), r, {}))
        before = {p: p.read_text(encoding="utf-8") for p in self.src.glob("*.md")}
        result = self.run_import(edited, "tien")
        for path, text in result.files.items():
            keep = lambda t: [ln for ln in t.split("\n") if ln.startswith("#") or OWNER_RE.match(ln)]
            self.assertEqual(keep(before[path]), keep(text))

    def test_unknown_style_warns_and_keeps_content_as_paragraph(self) -> None:
        stray = '<w:p><w:pPr><w:pStyle w:val="Normal"/></w:pPr><w:r><w:t>Đoạn kiểu lạ.</w:t></w:r></w:p>'
        edited = self.edit_docx(self.build_member_docx("tien"), lambda d, r: (
            self.insert_after_first_body_paragraph(d, stray), r, {}))
        result = self.run_import(edited, "tien")
        self.assertTrue(any("Normal" in w for w in result.warnings))
        self.assertTrue(any("Đoạn kiểu lạ." in text for text in result.files.values()))

    def insert_after_first_body_paragraph(self, doc: str, xml: str) -> str:
        end = doc.index("</w:p>", self.first_body_paragraph(doc).end()) + len("</w:p>")
        return doc[:end] + xml + doc[end:]

    def test_renamed_heading_fails_clearly_and_writes_nothing(self) -> None:
        docx = self.build_member_docx("tien")
        edited = self.edit_docx(docx, lambda d, r: (d.replace("Bối cảnh và lý do chọn đề tài", "Tên mới"), r, {}))
        before = self.snapshot()
        code, _, err = self.run_main(edited, "tien")
        self.assertEqual(code, 2)
        self.assertIn("Tên mới", err)
        self.assertEqual(before, self.snapshot())

    def test_dry_run_writes_nothing_but_reports_changes(self) -> None:
        docx = self.build_member_docx("tien")
        edited = self.edit_docx(docx, lambda d, r: (
            d.replace(self.first_body_paragraph(d).group(1), "Câu đã sửa.", 1), r, {}))
        before = self.snapshot()
        code, out, _ = self.run_main(edited, "tien", "--dry-run")
        self.assertEqual(code, 0)
        self.assertIn("[đổi]", out)
        self.assertEqual(before, self.snapshot())

    def test_write_mode_applies_the_change(self) -> None:
        docx = self.build_member_docx("tien")
        edited = self.edit_docx(docx, lambda d, r: (
            d.replace(self.first_body_paragraph(d).group(1), "Câu đã sửa.", 1), r, {}))
        code, _, _ = self.run_main(edited, "tien")
        self.assertEqual(code, 0)
        self.assertTrue(any("Câu đã sửa." in p.read_text(encoding="utf-8") for p in self.src.glob("*.md")))

    def test_missing_docx_fails_with_message(self) -> None:
        code, _, err = self.run_main(self.tmp / "khong-co.docx", "tien")
        self.assertEqual(code, 2)
        self.assertIn("docx", err)


class ImageTest(ImportTestCase):
    FIGURE = (
        '<w:p><w:pPr><w:pStyle w:val="Hinh"/></w:pPr><w:r><w:drawing><wp:inline><a:graphic xmlns:a="%s">'
        '<a:graphicData><a:blip xmlns:a="%s" r:embed="rIdNew"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
        '<w:p><w:pPr><w:pStyle w:val="Caption"/></w:pPr><w:r><w:t>Hình 9.9: Ảnh thử</w:t></w:r></w:p>'
    ) % (build_report.NS_A, build_report.NS_A)

    def add_figure(self, png: bytes, media_name: str = "word/media/new1.png") -> Path:
        rel = f'<Relationship Id="rIdNew" Type="{build_report.REL_IMAGE}" Target="{media_name[len("word/"):]}"/>'

        def edit(doc: str, rels: str):
            end = doc.index("</w:p>", self.first_body_paragraph(doc).end()) + len("</w:p>")
            return doc[:end] + self.FIGURE + doc[end:], rels.replace("</Relationships>", rel + "</Relationships>"), {media_name: png}
        return self.edit_docx(self.build_member_docx("tien"), edit)

    def test_new_image_is_saved_and_referenced(self) -> None:
        png = tiny_png(7)
        code, _, _ = self.run_main(self.add_figure(png), "tien")
        self.assertEqual(code, 0)
        name = next(f"tien-{n}.png" for n in range(1, 1000)
                    if not (build_report.DIAGRAMS / f"tien-{n}.png").exists())
        self.assertEqual((self.diagrams / name).read_bytes(), png)
        self.assertTrue(any(f"![Hình 9.9: Ảnh thử]({name})" in p.read_text(encoding="utf-8")
                            for p in self.src.glob("*.md")))

    def test_importing_same_image_twice_is_idempotent(self) -> None:
        edited = self.add_figure(tiny_png(7))
        self.run_main(edited, "tien")
        before = self.snapshot()
        result = self.run_import(edited, "tien")
        self.assertFalse(result.changed)
        self.assertEqual(before, self.snapshot())

    def test_image_keeps_extension_and_is_not_written_on_dry_run(self) -> None:
        edited = self.add_figure(tiny_png(9), "word/media/new1.jpeg")
        before = self.snapshot()
        result = self.run_import(edited, "tien")
        self.assertEqual([p.name for p in result.images], ["tien-1.jpeg"])
        self.run_main(edited, "tien", "--dry-run")
        self.assertEqual(before, self.snapshot())

    def test_existing_diagram_is_reused_by_content(self) -> None:
        existing = next(self.diagrams.glob("*.png"))
        edited = self.add_figure(existing.read_bytes())
        result = self.run_import(edited, "tien")
        self.assertEqual(result.images, {})
        self.assertTrue(any(f"]({existing.name})" in t for t in result.files.values()))


if __name__ == "__main__":
    unittest.main()
