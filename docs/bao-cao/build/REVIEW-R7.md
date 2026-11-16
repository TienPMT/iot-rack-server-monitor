# Ghi chú soát R7 (ghép và soát báo cáo)

Ngày soát: 16/11/2026. Bản tổng: `docs/bao-cao/IoT_GiamSatTuRackMayChu_BaoCao.docx`, render bằng LibreOffice ra 56 trang (khoảng 10 trang đánh số La Mã gồm bìa, cam đoan, phân công, mục lục, danh mục, và khoảng 45 trang đánh số Ả Rập).

## Đã kiểm tra

- Build `--all` (4 file), validate bằng `validate.py` của skill docx: cả 4 file PASSED, cả trước và sau khi sửa.
- Render PDF, xem toàn bộ trang ở 50 dpi dạng contact sheet, xem gần trang có sơ đồ tuần tự và ERD. Bìa, số trang La Mã rồi Ả Rập, đánh số tiêu đề, bảng không tràn lề, tên bảng ở trên và tên hình ở dưới, khối mã, hình đủ rõ: đều đạt.
- Văn phong bằng `style.py` và script riêng: không có "—", không có "–" giữa câu, không có ";" trong văn xuôi (chỉ có trong khối mã), không có cụm sáo rỗng, không có ngoặc kép cong, không có khoảng trắng thừa hoặc thiếu trước dấu câu, không có câu dài hơn 40 từ trong văn xuôi (chỉ khối mã). Đọc lại các chương 2, 3, 4, 6, 7 và phụ lục E: không thấy lỗi chính tả hay dấu.
- Số liệu thống nhất giữa các chương: ngưỡng 45/50/85, TTL 90/30 ngày, chu kỳ 5 giây, 500 điểm (chia 499), luật dự phòng 30 giây, ack timeout 10 giây, 114 test (tổng Bảng 6.1 = 114), 17 280 và 120 960 bản tin, khoảng trống 13 giờ (01:32 đến 14:32 UTC, 08:32 đến 21:32 giờ Việt Nam).
- Tham chiếu chéo: mọi "Bảng x.y", "Hình x.y", "mục 4.6, 4.7, 7.2" đều trỏ đúng mục tiêu. "Hình 6.1 và 6.2" là hình sẽ có khi có dữ liệu (đang nằm trong chỗ trống `[điền sau]`).
- Bảng viết tắt: không có dòng thừa. Đã thêm dòng thiếu cho FR và UTC.
- Quét dữ liệu nhạy cảm trên md và toàn bộ XML của 4 docx: không có host broker, IP, chuỗi kết nối, tên file khóa, tên dịch vụ DNS, mật khẩu. Chỉ có `0.0.0.0/0` (nói là không mở) và `ADMIN_PASSWORD=<mật khẩu>` (chỗ giữ chỗ).

## Đã sửa

- `src/00-front.md`: thêm FR và UTC vào bảng viết tắt (đã thử thêm DNS, IP, RAM nhưng làm bảng tràn sang trang mới, nên bỏ).
- `src/03-phan-tich-thiet-ke.md`: cột đầu Bảng 3.6 đổi "Phương thức" thành "HTTP" (tiêu đề bị ngắt chữ "Phươn g thức"); "17280" thành "17 280" cho thống nhất định dạng; nguồn chi phí EC2 ở Bảng 3.2 đổi thành "theo tính toán của nhóm" cho khớp chương 2; "Chương 6/7" trong câu đổi thành "chương 6/7" cho thống nhất với các chỗ khác.
- `src/07-ket-luan.md`: "(rule 4)" thành "(luật 4)"; bỏ in đậm đầu các gạch đầu dòng ở mục 7.2 (quy tắc "không in đậm lung tung"); câu "Tài khoản này chỉ có quyền đọc" chưa kiểm chứng, đổi thành chỗ trống `[điền sau: kiểm tra phân quyền trên broker]`.
- Builder: không sửa. Ghi nhận: chữ `mã` trong dòng dùng font Consolas, LibreOffice thay bằng Noto Serif khi render. Trên máy có Word và Consolas sẽ hiển thị đúng. Khối mã dùng Courier New.

## `[điền sau]` và khung còn lại, theo người

- Trí: 71 chỗ `[điền sau]`. Chương 6 có 37 (độ trễ Bảng 6.3, sai số Bảng 6.4, số liệu 7 ngày Bảng 6.6, đối chiếu Bảng 6.7, kết quả chạy test cuối), chương 4 có 16 (Bảng 4.3 hiệu chuẩn, thiết bị chuẩn), `00-front` 4 (mức độ hoàn thành), chương 2 có 2 (gói EMQX, gói M0), chương 3 có 3 (p95, uptime, tổng chi phí BOM), chương 7 có 4, phụ lục có 5 (nhật ký tuần, phiếu chéo, link repo, link clip).
- Tiến: 16 khung `[Tiến viết]`: chương 1 (4), chương 2 mục 2.4 (5), 3.4, 4.4, 6.3.3, 7.4.1, phụ lục A, B và khai báo AI.
- Tuấn: 4 khung: 2.2.3 WebSocket, 3.9 giao diện, 4.3.3 frontend, khai báo AI.
- Nam: 10 khung `[Nam viết]` (chương 5 có 3, Bảng 6.2 có 6, khai báo AI) cộng MSSV và lớp trên bìa và các ô kết quả TC01, TC02.

## Số trang (ước tính từ PDF)

Phần thân khoảng 45 trang. Phần Trí viết khoảng 41 trang, gồm các bảng và hình. Khung của Tiến khoảng 2 trang (chủ yếu chương 1), Tuấn khoảng 0,5 trang, Nam khoảng 1,5 trang (chương 5 gần một trang). Khi các bạn điền xong, tổng sẽ dài thêm.

## Cần người dùng quyết định

1. Bảng 4.4 có dòng "Tự đăng ký trước tên `admin`" dùng làm ví dụ chung. Nếu tài khoản admin thật đúng tên này thì nên đổi thành "tên của admin".
2. Quyền của tài khoản broker dùng trong dashboard (chỉ đọc hay không) chưa được kiểm chứng: cần xem phân quyền trên EMQX rồi điền vào mục 7.2.
3. Trang bìa có hai trang giống nhau (bìa ngoài và bìa phụ, đúng như mẫu khóa luận). Nếu thầy chỉ cần một thì bỏ một trang.
4. Chương 5 hiện chỉ là khung một trang của Nam.
5. Khối cấu hình systemd ở mục 4.5 có `WorkingDirectory=/home/ubuntu/...`. Đây là đường dẫn thông thường, không nhạy cảm, nhưng có thể thay bằng `<thư mục dự án>` nếu muốn kín hơn.
6. Mở file bằng Word, Ctrl+A rồi F9 để cập nhật mục lục và danh mục. Số trang trong PDF render bằng LibreOffice có thể lệch vài trang so với Word.
