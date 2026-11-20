import importlib.util
import sys
import unittest
from pathlib import Path

BUILD_SCRIPT = Path(__file__).resolve().parents[1] / "build_report.py"
spec = importlib.util.spec_from_file_location("build_report_cw", BUILD_SCRIPT)
build_report = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = build_report
spec.loader.exec_module(build_report)

TOTAL = 8504


def token_width(text: str) -> int:
    return len(text) * build_report.CHAR_WIDTH_DXA + build_report.CELL_PADDING_DXA


class ColumnWidthsTest(unittest.TestCase):
    def test_total_is_preserved(self) -> None:
        rows = [["STT", "Tên linh kiện", "Giá"], ["1", "Cảm biến nhiệt độ độ ẩm DHT22", "131.100"]]
        self.assertEqual(sum(build_report.column_widths(rows, TOTAL)), TOTAL)

    def test_total_is_preserved_for_eight_columns(self) -> None:
        rows = [[f"Cột{c}" for c in range(8)], [f"giá trị {c}" * 3 for c in range(8)]]
        self.assertEqual(sum(build_report.column_widths(rows, TOTAL)), TOTAL)

    def test_long_number_column_fits_its_token(self) -> None:
        rows = [["STT", "Tên", "Đơn giá"], ["1", "Cảm biến nhiệt độ và độ ẩm rất dài " * 3, "131.100"]]
        widths = build_report.column_widths(rows, TOTAL)
        self.assertGreaterEqual(widths[2], token_width("131.100"))
        self.assertGreaterEqual(widths[0], token_width("STT"))

    def test_wide_header_word_is_not_split(self) -> None:
        rows = [["Tổng", "Ghi chú"], ["5", "văn bản khá dài " * 10]]
        self.assertGreaterEqual(build_report.column_widths(rows, TOTAL)[0], token_width("Tổng"))

    def test_equal_content_gives_near_equal_widths(self) -> None:
        rows = [["aaaa", "bbbb", "cccc"], ["1111", "2222", "3333"]]
        widths = build_report.column_widths(rows, TOTAL)
        self.assertLessEqual(max(widths) - min(widths), 3)

    def test_text_column_wider_than_short_column(self) -> None:
        rows = [["STT", "Mô tả"], ["1", "một đoạn mô tả khá dài của linh kiện"]]
        widths = build_report.column_widths(rows, TOTAL)
        self.assertGreater(widths[1], widths[0])

    def test_markup_is_ignored(self) -> None:
        plain = build_report.column_widths([["abc", "de"], ["fgh", "ij"]], TOTAL)
        marked = build_report.column_widths([["**abc**", "`de`"], ["fgh", "ij"]], TOTAL)
        self.assertEqual(plain, marked)

    def test_deterministic(self) -> None:
        rows = [["A", "BB", "CCC"], ["dd", "eeee", "f"]]
        self.assertEqual(build_report.column_widths(rows, TOTAL), build_report.column_widths(rows, TOTAL))

    def test_ragged_rows_and_overflow_still_sum_to_total(self) -> None:
        rows = [[f"token{c}" * 4 for c in range(9)], ["x"]]
        widths = build_report.column_widths(rows, TOTAL)
        self.assertEqual(sum(widths), TOTAL)
        self.assertEqual(len(widths), 9)

    def test_overflow_shrinks_wide_columns_before_short_ones(self) -> None:
        rows = [["STT", "SL", *[f"mô tả{c}" + "x" * 10 for c in range(6)]], ["1", "2", *["y" * 12] * 6]]
        widths = build_report.column_widths(rows, TOTAL)
        self.assertEqual(sum(widths), TOTAL)
        self.assertGreaterEqual(widths[0], token_width("STT"))
        self.assertGreaterEqual(widths[1], token_width("SL"))

    def test_very_long_token_is_capped(self) -> None:
        rows = [["a", "b"], ["x" * 200, "y"]]
        widths = build_report.column_widths(rows, TOTAL)
        self.assertLess(widths[0], TOTAL)
        self.assertGreater(widths[1], 0)


if __name__ == "__main__":
    unittest.main()
