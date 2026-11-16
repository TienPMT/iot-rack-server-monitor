# Bộ dựng báo cáo Word

Dựng `docs/bao-cao/IoT_GiamSatTuRackMayChu_BaoCao.docx` từ file mẫu `CNTT-KLCN175_PhungTheBao_KhoaLuan.docx` (repo root, không sửa, không commit) và nguồn Markdown trong `docs/bao-cao/src/*.md` (sắp theo tên file).

## Chạy

```
python3 docs/bao-cao/build/build_report.py            # bản tổng
python3 docs/bao-cao/build/build_report.py --member tien|tuan|nam   # phan-viec/IoT_BaoCao_<Ten>.docx
python3 docs/bao-cao/build/build_report.py --all      # cả 4 file
```

Chỉ dùng thư viện chuẩn của Python 3. Kiểm tra bằng `scripts/office/validate.py` của skill docx (cần `defusedxml`, `lxml`).

## Build ổn định và chốt chống ghi đè

- Build tất định: zip dùng mốc giờ cố định 1980-01-01, thứ tự entry theo file mẫu, nên dựng lại khi nguồn không đổi cho ra file giống từng byte. `core.xml` (created/modified) cũng đặt cố định `1980-01-01T00:00:00Z`, không lấy giờ máy.
- `docs/bao-cao/build/.build-hashes.json` (commit vào git) lưu sha256 của từng docx sau mỗi lần ghi. Trước khi ghi, nếu một file ra đã có mà khác hash đã lưu (tức bị sửa ngoài script), script dừng, in tên file, không ghi file nào và thoát mã 2. Cách xử lý: nhập phần sửa vào nguồn bằng `import_member.py`, hoặc chạy lại với `--force` để ghi đè và làm mới hash.
- Chưa có `.build-hashes.json` (hoặc file chưa có hash): file hiện có được coi là sạch nếu giống hệt bản dựng mới, ngược lại bị chặn. Lần đầu với file cũ dựng bằng bản script trước, chạy `--all --force` một lần.
- Tùy chọn cho test: `--out-dir <thư mục>` thay `docs/bao-cao`, `--hash-file <file>`.

```
python3 docs/bao-cao/build/build_report.py --all --force
python3 -m unittest discover -s docs/bao-cao/build/tests   # test, ghi vào thư mục tạm
```

Sau khi mở bằng Word, nhấn Ctrl+A rồi F9 để cập nhật mục lục, danh mục hình, danh mục bảng và số trang. Bản tổng đặt sẵn `updateFields`, Word sẽ hỏi cập nhật khi mở.

## Cú pháp nguồn

- `#`, `##`, `###`: chương, mục, tiểu mục (đánh số tự động theo style). `#! Tiêu đề` và `##! Tiêu đề`: tiêu đề không số (`Tieu de khong so`, `Tieu de muc khong so`).
- Đoạn văn là các dòng liên tiếp, ngăn bằng dòng trống. `- ` là gạch đầu dòng.
- Bảng dạng `| a | b |` (dòng đầu là tiêu đề). Dòng `Bảng 6.1: Tên bảng` ngay trước bảng thành tên bảng đặt phía trên.
- Ảnh: `![Hình 3.1: Tên hình](file.png)`, tìm trong `docs/bao-cao/diagrams/` rồi `src/`. Ảnh được co về bề rộng chữ, giữ tỉ lệ. Tên hình đặt bên dưới.
- Tên hình và bảng là trường SEQ thật của Word (`SEQ Hình`, `SEQ Bảng`, kèm `\r` để đúng số x.y), nên F9 vẫn lập được danh mục. Số x.y do người viết gõ, script cảnh báo nếu lệch số chương hoặc số thứ tự.
- Khối mã: mở và đóng bằng ```` ``` ````. Mỗi dòng thành một đoạn Courier New 10, giãn dòng đơn, nền xám nhạt. Giữ dòng ≤ 70 ký tự để không bị xuống dòng.
- Inline: `**đậm**`, `*nghiêng*`, `` `mã` ``. `[điền sau: ...]` và `[Tiến viết ...]`, `[Tuấn viết ...]`, `[Nam viết ...]`, `[Trí viết ...]` được tô vàng.
- Chỉ thị: khối `:::cover ... :::` (dữ liệu bìa, xem `00-front.md`), `:::sign` (ngày và bảng chữ ký), `:::toc`, `:::lof`, `:::lot`.
- File `00-*.md` là phần trước chương (bìa, cam đoan, mục lục). Phần còn lại là thân báo cáo.

## Phân công cho file riêng

Dòng `<!-- owner: tien -->` (tien, tuan, nam, tri) đặt ngay trước một tiêu đề: mục đó và các mục con thuộc người đó, đến khi gặp tiêu đề cùng cấp hoặc cao hơn. Mặc định là `tri`. File riêng chứa khối hướng dẫn, các mục của người đó và tiêu đề cha của chúng để số thứ tự khớp bản tổng.
