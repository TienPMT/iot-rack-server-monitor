"""Test dựng báo cáo: build tất định và chốt chống ghi đè (ghi vào thư mục tạm)."""
import contextlib
import importlib.util
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

BUILD_SCRIPT = Path(__file__).resolve().parents[1] / "build_report.py"
FULL_NAME = "IoT_GiamSatTuRackMayChu_BaoCao.docx"
MEMBER_FILES = [f"phan-viec/IoT_BaoCao_{n}.docx" for n in ("Tien", "Tuan", "Nam")]
ALL_FILES = [FULL_NAME, *MEMBER_FILES]

spec = importlib.util.spec_from_file_location("build_report", BUILD_SCRIPT)
build_report = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = build_report
spec.loader.exec_module(build_report)


class BuildTestCase(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.out = Path(tmp.name) / "out"
        self.hash_file = Path(tmp.name) / "hashes.json"

    def run_build(self, *extra: str) -> tuple[int, str]:
        argv = ["--all", "--out-dir", str(self.out), "--hash-file", str(self.hash_file), *extra]
        err = io.StringIO()
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(err):
            code = build_report.main(argv)
        return code, err.getvalue()

    def read_outputs(self) -> dict[str, bytes]:
        return {n: (self.out / n).read_bytes() for n in ALL_FILES}

    def stored_hashes(self) -> dict[str, str]:
        return json.loads(self.hash_file.read_text(encoding="utf-8"))

    def tamper(self, name: str) -> bytes:
        data = (self.out / name).read_bytes() + b"x"
        (self.out / name).write_bytes(data)
        return data


class DeterminismTest(BuildTestCase):
    def test_building_twice_gives_identical_bytes(self) -> None:
        self.assertEqual(self.run_build()[0], 0)
        first = self.read_outputs()
        self.assertEqual(self.run_build()[0], 0)
        self.assertEqual(first, self.read_outputs())

    def test_zip_entries_use_fixed_timestamp(self) -> None:
        self.run_build()
        with zipfile.ZipFile(self.out / FULL_NAME) as z:
            stamps = {i.date_time for i in z.infolist()}
        self.assertEqual(stamps, {build_report.FIXED_DATE_TIME})


class OverwriteGuardTest(BuildTestCase):
    def test_hashes_are_stored_sorted_after_build(self) -> None:
        self.run_build()
        hashes = self.stored_hashes()
        self.assertEqual(len(hashes), 4)
        self.assertEqual(list(hashes), sorted(hashes))

    def test_modified_output_blocks_build_with_nonzero_exit(self) -> None:
        self.run_build()
        self.tamper(MEMBER_FILES[0])
        code, err = self.run_build()
        self.assertNotEqual(code, 0)
        self.assertIn("IoT_BaoCao_Tien.docx", err)

    def test_blocked_build_writes_no_file(self) -> None:
        self.run_build()
        tampered = self.tamper(MEMBER_FILES[1])
        (self.out / FULL_NAME).unlink()
        hashes_before = self.hash_file.read_bytes()
        self.run_build()
        self.assertFalse((self.out / FULL_NAME).exists(), "bản tổng không được ghi khi có file bị chặn")
        self.assertEqual((self.out / MEMBER_FILES[1]).read_bytes(), tampered)
        self.assertEqual(self.hash_file.read_bytes(), hashes_before)

    def test_force_overwrites_modified_output_and_refreshes_hashes(self) -> None:
        self.run_build()
        original = self.read_outputs()
        self.tamper(FULL_NAME)
        code, _ = self.run_build("--force")
        self.assertEqual(code, 0)
        self.assertEqual(original, self.read_outputs())
        key = build_report.hash_key(self.out / FULL_NAME)
        self.assertEqual(self.stored_hashes()[key], build_report.sha256(original[FULL_NAME]))

    def test_missing_hash_file_accepts_output_equal_to_fresh_build(self) -> None:
        self.run_build()
        self.hash_file.unlink()
        code, _ = self.run_build()
        self.assertEqual(code, 0)
        self.assertTrue(self.hash_file.is_file())

    def test_missing_hash_file_blocks_output_that_differs_from_fresh_build(self) -> None:
        self.run_build()
        self.hash_file.unlink()
        self.tamper(FULL_NAME)
        code, err = self.run_build()
        self.assertNotEqual(code, 0)
        self.assertIn(FULL_NAME, err)

    def test_missing_output_is_built_without_force(self) -> None:
        self.run_build()
        (self.out / MEMBER_FILES[2]).unlink()
        code, _ = self.run_build()
        self.assertEqual(code, 0)
        self.assertTrue((self.out / MEMBER_FILES[2]).is_file())


if __name__ == "__main__":
    unittest.main()
