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

## R12: cắt thân báo cáo cho khớp 25–40 trang

Đo bằng LibreOffice, tính từ trang "CHƯƠNG 1" đến trang trước "PHỤ LỤC" (phần trước chương, gồm mục lục, không tính).

| Chương | Trước (trang) | Sau (trang) |
|---|---|---|
| 1 (Tiến) | 1 | 1 |
| 2 | 8 | 5 |
| 3 | 13 | 9 |
| 4 | 10 | 5 |
| 5 (Nam) | 1 | 1 |
| 6 | 8 | 5 |
| 7 | 6 | 4 |
| **Thân** | **47** | **30** |
| Phụ lục | 2 | 18 |

Dự trù Tiến, Tuấn, Nam thêm khoảng 8 đến 10 trang thì thân còn khoảng 38 đến 40, nên nếu vượt thì cắt tiếp phụ lục G chứ không cắt thêm số liệu.

Chuyển sang "Phụ lục G: Chi tiết kỹ thuật" (G.1 đến G.13), số liệu và câu chữ giữ nguyên:

- Chương 2: bảng ánh xạ các lớp IoT (Bảng G.1), bảng so sánh MQTT và HTTP (G.2), chi tiết EMQX, EC2, Atlas kèm Hình G.1 và G.2 (G.3). Thân giữ Bảng 2.1 (QoS), Hình 2.1, Bảng 2.2 và đoạn ngắn cho mỗi nền tảng.
- Chương 3: sơ đồ use case và mô tả (G.4), sơ đồ và mô tả luồng mất kết nối (G.5), chi tiết lưu trữ (công thức gom điểm, singleton), bảng API đầy đủ (Bảng G.3), quy tắc kiểm tra đầu vào và mã lỗi (G.6). Thân giữ Hình 3.1 đến 3.3, Bảng 3.1 đến 3.6 (Bảng 3.6 rút gọn cột mục đích).
- Chương 4: bảng công cụ và cây thư mục (G.7), 5 đoạn mã (controlPublisher, kiểm tra telemetry, gom điểm, trạng thái thiết bị, nối lại MQTT) (G.8), mẫu systemd, Caddy, createAdmin, cập nhật mã (G.9), cách hũ muối và cảm biến nước (G.10), 5 trong 10 dòng bảng lỗi (G.11, Bảng G.5). Thân giữ 2 đoạn mã (decideCommands, luật dự phòng của firmware).
- Chương 6: cột "Kiểm tra gì" của bảng test (Bảng G.6), bảng dữ liệu thu thập (Bảng G.7) (G.12).
- Chương 7: Hình phân quyền broker (Hình G.5, G.13). Rút gọn các gạch đầu dòng, gộp các hạn chế liên quan, giữ đủ ý.
- Bỏ khỏi thân phần lặp giữa Chương 2, 3 và 4 (QoS, retained, LWT, TTL, rule engine chỉ giải thích đầy đủ một lần).

Đánh số lại: Hình 3.2 (cũ 3.3) và 3.3 (cũ 3.5); Bảng 4.1 (cũ 4.2), 4.2 (cũ 4.3), 4.3 (cũ 4.4); Bảng 2.1 (cũ 2.2), 2.2 (cũ 2.4); Bảng 6.5 (cũ 6.6), 6.6 (cũ 6.7). Mục Chương 4 gộp 4.1 và 4.2 nên hiệu chuẩn là 4.5 và lỗi là 4.6. Đã sửa mọi tham chiếu chéo trong `src/*.md` và kiểm bằng script: mọi "Bảng/Hình x.y" đều có tên. Chú thích phụ lục dùng nhãn "Bảng G.n", "Hình G.n" (vẫn là trường SEQ), nên builder in cảnh báo số thứ tự (nó đòi tiền tố 7); chỉ là cảnh báo, build vẫn thành công. Bảng viết tắt bỏ dòng UTC (không còn dùng).

## R13: cắt phần của Trí theo khung trang của thầy

Đo bằng LibreOffice: số trang từ trang đầu chương đến trang đầu chương sau, kèm ước lượng độ đầy trang cuối. "Trí còn lại" là số trang chương trừ chỗ các khung `[Tiến viết]`, `[Tuấn viết]`, `[Nam viết]` chiếm (ước lượng thô), nên chỉ mang tính gần đúng. Thân 30 trang xuống 27 trang (Chương 1 trang 13 đến Chương 7 hết trang 39, Phụ lục từ trang 40, 59 trang cả file).

| Chương | Trước (trang) | Sau (trang) | Trí còn lại (ước lượng) | Đích |
|---|---|---|---|---|
| 2 | 5,0 | 3,9 | 2,9 | 3 |
| 3 | 8,7 | 7,0 | 6,7 | 6,5 |
| 4 | 4,7 | 4,3 | 4,0 | 4 |
| 6 | 4,9 | 3,9 | 3,3 | 3 |
| 7 | 3,3 | 2,8 | 2,65 | 2,5 |

Chuyển sang Phụ lục G (số liệu và câu chữ giữ nguyên, chỉ bỏ phần lặp):

- Chương 2: bảng QoS (Bảng G.8, G.14), đoạn đánh đổi của JWT và chi tiết retained, keepalive, cổng 1883 (G.14). Ba đoạn mô tả nền tảng rút còn một đoạn, chi tiết đã có ở G.3.
- Chương 3: bảng collection (Bảng G.9, G.16), bảng topic MQTT (Bảng G.10, G.17), chi tiết lệnh tay, bộ nhớ đệm lệnh, luật dự phòng khi DHT22 lỗi, định danh client, cách ghi mẫu độ trễ (G.15). Luồng mất kết nối rút còn 4 câu vì G.5 đã có đủ.
- Chương 4: bỏ các câu lặp lại G.7 và G.10; phần triển khai và hiệu chuẩn giữ các số.
- Chương 6: cách kiểm thử bằng đối tượng giả, cách đo độ trễ (nearest-rank, chuyển manual rồi về auto, ack lạ), mô tả đợt 7 ngày, khoảng trống 13 giờ và bộ dữ liệu cũ 877 bản ghi (G.12).
- Chương 7: đoạn phân quyền broker (blacklist, whitelist, quyền tối thiểu) chuyển vào G.13, thân còn bản tóm tắt và giữ nguyên mọi hạn chế, hướng phát triển.

Đánh số lại: Bảng 2.1 (cũ 2.2, bảng QoS cũ 2.1 sang G.8); Chương 3: Bảng 3.3 (rule engine, cũ 3.4), Bảng 3.4 (API, cũ 3.6), bảng topic và collection sang G.10 và G.9. Hình không đổi. Đã sửa mọi tham chiếu trong `src/*.md` (gồm chỗ nhắc "Bảng 3.6" trong khung của Tuấn, nay là "Bảng 3.4") và kiểm bằng script: mọi "Bảng/Hình x.y hoặc G.n", "mục x.y" và "Phụ lục G.n" đều tồn tại, ngoại lệ duy nhất là "Hình 6.1 và 6.2" trong câu `[điền sau]` (hình chưa có, không phải chú thích). Bảng viết tắt rà lại: mọi dòng vẫn còn dùng, không bỏ dòng nào. Builder vẫn cảnh báo (không chặn) số thứ tự cho chú thích G.x.

Việc giữ nguyên: rubric từng chương vẫn hiện trong thân (Chương 3 giữ yêu cầu, sơ đồ khối, luồng dữ liệu, ERD, API, chiến lược lưu trữ; Chương 4 giữ 2 đoạn mã, hiệu chuẩn, bảng lỗi 5 dòng; Chương 6 giữ bảng test, bảng đo có khung, so sánh mục tiêu), mọi `[điền sau]` và khung của Tiến, Tuấn, Nam.

Còn lệch đích: Chương 3 khoảng 0,2 trang, Chương 6 khoảng 0,3 trang, Chương 7 khoảng 0,15 trang. Muốn giảm tiếp thì chuyển Bảng 3.2 hoặc Hình 3.2 sang phụ lục.
