#! Phụ lục

<!-- owner: tien -->
##! Phụ lục A: Bảng BOM đầy đủ

[Tiến viết: bảng linh kiện, số lượng, đơn giá, nguồn mua.]

<!-- owner: tien -->
##! Phụ lục B: Ảnh quá trình làm

[Tiến viết: ảnh các bước lắp ráp và thử nghiệm.]

##! Phụ lục C: Nhật ký công việc theo tuần

[điền sau: nhật ký từng tuần]

##! Phụ lục D: Phiếu đánh giá chéo

[điền sau: phiếu đánh giá chéo]

##! Phụ lục E: Khai báo sử dụng AI

Phần này khai báo việc dùng trợ lý AI của Trí. Mỗi thành viên khác tự khai báo phần của mình ở cuối phụ lục.

Trí dùng một trợ lý AI lập trình (Claude Code của Anthropic) trong quá trình làm bài. Các phần việc có dùng và cách nhóm kiểm chứng như sau.

- Mã backend: AI gợi ý cấu trúc, viết nháp hàm và test, rà soát mã để tìm lỗi. Nhóm đọc lại từng thay đổi, chạy toàn bộ test tự động và tự thử trên hệ thống thật. Các lỗi tìm được ở Bảng 4.4 đều có test tái hiện.
- Tài liệu và báo cáo: AI soạn nháp, gợi ý cách diễn đạt, soát chính tả và dấu câu. Nhóm đối chiếu mọi số liệu và mọi khẳng định kỹ thuật với mã nguồn, test hoặc log. Chỗ chưa có số đo được ghi `[điền sau]`, không điền số ước đoán.
- Sơ đồ: AI viết mã PlantUML cho sơ đồ khối, triển khai, tuần tự và ERD. Nhóm đối chiếu sơ đồ với mã, ví dụ ERD đối chiếu với năm model Mongoose.
- Triển khai: AI gợi ý lệnh và cấu hình systemd, Caddy. Nhóm tự chạy trên máy chủ và kiểm tra kết quả.

Nhóm không dùng AI để tạo số liệu đo, kết quả kiểm thử hay ảnh chụp. Mọi số liệu trong báo cáo đến từ phép đo hoặc từ mã nguồn của nhóm. Nhóm chịu trách nhiệm về nội dung của báo cáo, kể cả các phần có AI hỗ trợ.

[Tiến viết: khai báo AI của Tiến, nếu có.]

[Tuấn viết: khai báo AI của Tuấn, nếu có.]

[Nam viết: khai báo AI của Nam, nếu có.]

##! Phụ lục F: Liên kết mã nguồn và clip

- Mã nguồn: https://github.com/TienPMT/iot-rack-server-monitor
- Clip demo: [điền sau: link clip]
