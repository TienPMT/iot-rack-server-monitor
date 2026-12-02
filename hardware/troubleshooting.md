# Nhật ký sự cố phần cứng, cách khắc phục và lưu ý demo

Tài liệu tổng hợp các lỗi phần cứng thực tế đã gặp trong quá trình lắp ráp, chạy thử nghiệm dài ngày và các lưu ý vận hành khi trình diễn trực tiếp.

## 1. Tải 12 V (quạt và đèn còi) tự chạy ngay khi cấp nguồn

- **Hiện tượng:** Khi vừa cấp nguồn `12 V` ở lần đấu nối đầu tiên, quạt làm mát và đèn còi `12 V` chạy liên tục dù nhiệt độ bình thường và không có nước rò rỉ.
- **Nguyên nhân đã xác định:**
  1. Dây tải `12 V` bị đấu nhầm sang chân thường đóng **`NC`** thay vì chân thường hở **`NO`** trên domino của Module Relay.
  2. Trên topic `rack01/control` của broker còn tồn tại bản tin **`retained`** mang lệnh `"ON"` từ phiên thử nghiệm trước, khiến ESP32 vừa kết nối MQTT là kích relay ngay lập tức.
- **Cách khắc phục:** Chuyển dây cực dương tải `12 V` sang chân **`NO`** (`NC` để hở), đồng thời xóa bản tin `retained` cũ trên broker trước khi vận hành chính thức.

## 2. Hiện tượng cảm biến DHT22 bị treo (`NaN`) và hướng xử lý

- **Nguyên nhân:** Cảm biến DHT22 giao tiếp 1-Wire nhạy cảm với nhiễu xung đóng cắt hoặc sụt áp thoáng qua trên đường dây. Khi xảy ra khóa bus nội bộ (latch-up), cảm biến liên tục trả về `NaN`.
- **Cơ chế giảm thiểu hiện tại trong [`esp32/esp32.ino`](../esp32/esp32.ino):**
  - Nếu đọc lỗi, ESP32 vẫn gửi gói báo lỗi `{"water_leak": <bool>, "sensor_error": "dht22"}` để giữ luồng giám sát rò nước không bị gián đoạn.
  - Cứ sau **`DHT_REINIT_FAILS = 6`** lần lỗi liên tiếp (~30 giây), firmware tự gọi lại `dht.begin()`.
  - Nếu lỗi liên tục quá **`DHT_RESTART_MS = 300.000 ms`** (5 phút), firmware thực hiện `ESP.restart()` tối đa **`DHT_MAX_AUTO_RESTARTS = 3`** lần liên tiếp.
- **Giới hạn phần cứng & hướng cải tiến triệt để:** `ESP.restart()` chỉ là soft reset nên nguồn `3V3` cấp cho DHT22 không bị ngắt. Để reset cứng được cảm biến khi treo nặng, phiên bản phần cứng tiếp theo sẽ nối chân `VCC` của DHT22 qua một chân GPIO rảnh (hoặc mạch công tắc MOSFET) để firmware chủ động cắt nguồn `1 – 2 giây` (power-cycle) rồi cấp lại trước khi `dht.begin()`.

## 3. Lưu ý nguồn điện và Wi-Fi khi demo tại phòng học

- **Wi-Fi 2,4 GHz:** ESP32 chỉ hỗ trợ băng tần **2,4 GHz** (không bắt được Wi-Fi 5 GHz). Khi phát điểm truy cập từ điện thoại, cần kiểm tra cấu hình SSID/mật khẩu khớp với `esp32/secrets.h` đang nạp trên board và bật chế độ tương thích 2,4 GHz (nếu dùng iPhone).
- **Nguồn trình diễn:** Sử dụng **Adapter `12 V DC`** kèm dây nối dài để kéo đủ quạt và đèn còi `12 V`. Nếu dùng sạc dự phòng `5 V` qua cổng Micro USB để test nhanh phần mềm, phải **rút nguồn `12 V` và dây `VIN`** trước khi cắm USB (lưu ý khi cấp `5 V` qua USB sẽ không có `12 V` chạy tải quạt/còi).
