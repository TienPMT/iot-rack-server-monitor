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

## Ghép phần của thành viên

Quy trình: thành viên viết trong file khung của mình (`phan-viec/IoT_BaoCao_<Ten>.docx`), giữ nguyên style và tiêu đề, rồi gửi lại. Trí chạy nhập, xem diff, dựng lại và commit:

```
python3 docs/bao-cao/build/import_member.py <file.docx> --member tien|tuan|nam --dry-run   # xem trước
python3 docs/bao-cao/build/import_member.py <file.docx> --member tien|tuan|nam             # ghi vào src/ và diagrams/
git diff docs/bao-cao/src/                                                                  # rà soát
python3 docs/bao-cao/build/build_report.py --all                                            # dựng (xem lưu ý chốt bên dưới)
git add ... && git commit
```

- Chỉ thay thân các mục có `<!-- owner: <member> -->` của người đó. Dòng owner và dòng tiêu đề giữ như trong `src`. Mục của người khác hay không có chủ không bao giờ bị sửa. Script không tự dựng lại báo cáo.
- Khớp mục theo chữ tiêu đề (không phân biệt hoa thường và khoảng trắng, bỏ số thứ tự đầu tiêu đề, chuẩn hóa Unicode NFC). Tiêu đề có nội dung mà không khớp mục nào trong nguồn (bị đổi tên hoặc thêm mới) thì dừng với mã 2, không ghi gì, và in danh sách mục còn thiếu. Chọn dừng thay vì đoán theo thứ tự vì ghép nhầm sẽ ghi đè nội dung của mục khác. Cách xử lý: đặt lại đúng tên tiêu đề rồi chạy lại. Tiêu đề thuộc người khác có nội dung thì chỉ cảnh báo và bỏ qua. Mục của người đó không có trong file thì giữ nguyên.
- Mục nào nội dung không đổi (so sánh sau khi chuẩn hóa xuống dòng, khoảng trắng, dòng phân cách bảng) thì giữ nguyên từng dòng của nguồn. Mục có đổi bị viết lại toàn bộ thân từ file docx, nên cách ngắt dòng trong mục đó theo dạng một đoạn một dòng.
- Style nhận ra: Heading 1/2/3 và hai tiêu đề không số, `Noi dung` (đoạn), `Gach dau dong cap 1` (`- `), bảng (dòng đầu là tiêu đề) cùng `Chu thich bang` (`Bảng x.y: tên` đặt trước bảng), `Hinh` kèm `Caption` (`![Hình x.y: tên](...)`), khối mã (nền xám F2F2F2), chữ đậm, nghiêng, Consolas thành `**`, `*`, `` ` ``. Chữ còn tô vàng giữ nguyên dạng `[...]`. Style lạ (kể cả Normal) coi là đoạn văn và có cảnh báo. Bỏ qua đoạn trống, ngắt trang, comment.
- Ảnh mới lưu vào `diagrams/<member>-<n>.<đuôi gốc>`. Ảnh trùng từng byte với file đã có trong `diagrams/` (ưu tiên file mục đó đang dùng) thì dùng lại tên cũ, nên nhập lại cùng một file không sinh ảnh thừa.
- Giới hạn: mất định dạng ngoài những kiểu trên (màu, cỡ chữ, căn lề, gạch chân, danh sách lồng nhau, ô gộp trong bảng, chú thích cuối trang); chữ đậm trong dòng tiêu đề bảng bị coi là mặc định; ký tự `|` trong ô bảng chưa được thoát; comment HTML trong thân mục bị viết lại sẽ mất.

Chốt chống ghi đè (R8): bản dựng ghi lại hash của mỗi file trong `phan-viec/`. Nếu file thành viên gửi lại được đặt vào `phan-viec/` (hoặc commit vào đó), hash khác nên `build_report.py` dừng và không ghi file nào. Thứ tự đúng: nhập file đó trước (trỏ thẳng vào file cũng được), rồi mới dựng với `--force`, hoặc `--member <ten> --force` chỉ cho riêng file đó. Sau khi nhập, nội dung đã nằm trong `src/` nên dựng lại file khung không làm mất phần của thành viên. Không chạy `--force` trước khi nhập vì sẽ ghi đè file họ gửi.
