# Cải tiến thiết bị và kết nối MQTT — rủi ro và giải pháp

Tài liệu đề xuất các hướng mở rộng phần thiết bị (ESP32) và kết nối MQTT. Mỗi cải tiến nêu rõ
rủi ro bảo mật đi kèm, cách tấn công có thể diễn ra, và giải pháp. Đây là phân tích thiết kế cho
giai đoạn phát triển tiếp theo, chưa triển khai trong phạm vi đồ án.

## 1. Giám sát nhiều tủ rack cùng lúc

**Mô tả cải tiến:** mở rộng từ một tủ (rack01) lên nhiều tủ (rack01, rack02, rack03), mỗi tủ một ESP32,
dùng chung một broker và một dashboard.

**Rủi ro đi kèm:** nếu phân quyền chủ đề (ACL) không tách theo từng tủ, một tủ có thể điều khiển hoặc
đọc dữ liệu của tủ khác.

**Cách tấn công hoạt động:** kẻ tấn công chiếm được tài khoản MQTT của tủ rack02 (hoặc một thiết bị
bị lỗi) rồi publish lệnh lên chủ đề `rack01/control`. Nếu ACL chỉ cấp quyền chung cho tiền tố `rack`,
thiết bị của tủ 2 sẽ điều khiển được tủ 1.

**Giải pháp:**
- Mỗi thiết bị một tài khoản MQTT riêng, ACL chỉ cho phép đúng chủ đề của tủ đó (ví dụ `rack02/#`).
- Đặt tên chủ đề theo không gian riêng của từng tủ, không dùng quyền theo tiền tố chung.
- Dashboard dùng tài khoản chỉ đọc, không được publish lên bất kỳ chủ đề control nào.

## 2. Cập nhật firmware từ xa (OTA)

**Mô tả cải tiến:** nạp firmware mới cho ESP32 qua mạng (over the air) thay vì cắm cáp, để vá lỗi và
thêm tính năng mà không cần tới tận nơi.

**Rủi ro đi kèm:** nếu không kiểm tra nguồn gốc firmware, kẻ tấn công có thể nạp firmware độc hại,
chiếm toàn quyền thiết bị.

**Cách tấn công hoạt động:** kẻ tấn công đặt một máy chủ cập nhật giả, hoặc chen vào giữa đường truyền
(nếu tải firmware qua HTTP không mã hóa), rồi đẩy một bản firmware có cửa hậu xuống ESP32. Thiết bị
cài đặt mà không biết, từ đó gửi dữ liệu giả hoặc tắt relay bảo vệ.

**Giải pháp:**
- Ký số bản firmware; ESP32 chỉ cài khi chữ ký hợp lệ bằng khóa công khai nạp sẵn trong thiết bị.
- Tải firmware qua HTTPS và kiểm tra chứng chỉ máy chủ (tránh tấn công xen giữa).
- So khớp mã băm (checksum) của firmware trước khi ghi vào bộ nhớ.

## 3. Tự động cấp tài khoản cho thiết bị mới (provisioning)

**Mô tả cải tiến:** khi lắp thêm ESP32, thiết bị tự xin tài khoản MQTT thay vì phải tạo tay trên EMQX.

**Rủi ro đi kèm:** luồng tự cấp nếu không kiểm soát sẽ cho phép thiết bị giả mạo đăng ký và gia nhập hệ thống.

**Cách tấn công hoạt động:** kẻ tấn công giả làm một ESP32 mới, gọi vào luồng cấp tài khoản và nhận được
một tài khoản MQTT hợp lệ. Từ đó chúng có chỗ đứng hợp pháp trong hệ thống để gửi dữ liệu giả hoặc dò thêm.

**Giải pháp:**
- Dùng mã cấp phép (provisioning token) một lần, có hạn, phát riêng cho từng thiết bị khi lắp đặt.
- Cấp cho mỗi thiết bị một chứng chỉ riêng và dùng xác thực hai chiều (mTLS) thay cho tài khoản dùng chung.
- Ghi nhật ký mọi lần cấp tài khoản và cảnh báo khi có đăng ký bất thường.

## 4. Thêm cảm biến và cơ cấu điều khiển mới

**Mô tả cải tiến:** bổ sung cảm biến khói, cảm biến cửa, hoặc điều khiển thêm thiết bị (khóa cửa tủ,
đèn báo) qua các chủ đề MQTT mới.

**Rủi ro đi kèm:** mỗi lệnh điều khiển mới là một bề mặt tấn công mới nếu không kiểm tra nội dung lệnh.

**Cách tấn công hoạt động:** kẻ tấn công gửi một gói lệnh có cấu trúc lạ hoặc giá trị ngoài dự kiến
tới chủ đề điều khiển mới. Nếu firmware làm theo mà không kiểm tra, thiết bị có thể hành động sai
(ví dụ mở khóa cửa tủ).

**Giải pháp:**
- Định nghĩa rõ lược đồ (schema) cho từng loại lệnh, firmware chỉ chấp nhận đúng trường và đúng giá trị cho phép.
- Giữ nguyên nguyên tắc chỉ tài khoản backend được publish lệnh; các lệnh quan trọng (mở khóa) cần thêm xác nhận.
- Ghi lại và giám sát các lệnh điều khiển để phát hiện lệnh bất thường.
