# KẾ HOẠCH PHÁT TRIỂN PHẦN MỀM & BẢO MẬT

**Dự án:** iot-rack-server-monitor
**Mục tiêu:** Hoàn thiện Lớp 3, 4, 5, 6 theo chuẩn kiến trúc MVC
**LƯU Ý quản lý GitHub:** phải chia nhỏ công việc để `commit` code liên tục.
**Github:** https://github.com/TienPMT/iot-rack-server-monitor
---

## 1. Backend & Database (Phan Thanh Trí)

**Mục tiêu:** Xây dựng hệ thống, xử lý luồng dữ liệu, tự động hóa và bảo mật API.

**Nhiệm vụ chi tiết:**

- **Thiết lập MVC & MongoDB:** Tổ chức code Node.js theo cấu trúc `models`, `controllers`, `routes`, `services`. Khởi tạo 3 bảng MongoDB: `Users`, `SensorData`, `RuleConfigs`.
- **Xác thực JWT (Auth):** Viết API `/api/login` và `/api/register`. Mật khẩu phải được băm (bcrypt) trước khi lưu. Thiết lập middleware để phân quyền Admin/User.
- **Tiến trình MQTT Subscriber:** Viết service lắng nghe topic `rack01/telemetry`. Khi có dữ liệu, ghi ngay vào MongoDB để đảm bảo yêu cầu lưu trữ chuỗi thời gian 7 ngày.
- **Bộ não Rule Engine:** Viết logic phân tích dữ liệu tự động. Nếu nhiệt độ > ngưỡng (cấu hình trong DB) hoặc ngập nước, tự động `publish` lệnh bật quạt/còi xuống topic `rack01/control`.
- **Tài liệu hóa API:** Dùng Swagger hoặc xuất Postman Collection cho các API đã viết.

**Cách test không cần phần cứng:**

- Dùng **Postman** để test các API Login/History.
- Dùng **MQTT Explorer** đóng vai ESP32: Tự gõ một chuỗi JSON (vd: `{"temperature": 36, "water_leak": true}`) và publish lên topic `rack01/telemetry` để xem Backend có tự động chép vào DB và nhả lệnh bật quạt ra không.

---

## 2. Frontend UI/UX (Phạm Anh Tuấn)

**Mục tiêu:** Nâng cấp Web Dashboard thành một ứng dụng quản trị, hiển thị Realtime và Responsive.

**Nhiệm vụ chi tiết:**

- **Nâng cấp Công nghệ (Tùy chọn):** Chuyển sang React.js/Tailwind CSS để giao diện hiện đại hơn.
- **Tích hợp Luồng Đăng nhập:** Hoàn thiện trang Login. Code logic lưu Token JWT vào bộ nhớ trình duyệt và đính kèm Token này vào Header mỗi khi gọi API Backend.
- **Hiển thị Realtime:** Kết nối trực tiếp vào HiveMQ Cloud bằng thư viện `MQTT.js` (hoặc WebSocket). Giao diện bắt buộc phải tự nhảy số khi có dữ liệu mà **không được bấm F5 tải lại trang**.
- **Biểu đồ Lịch sử:** Tối ưu hóa Chart.js. Thêm tính năng cho phép người dùng chọn xem lịch sử theo các mốc thời gian (vd: 1 giờ, 24 giờ, 7 ngày) bằng cách gọi API `/api/history` từ Backend.
- **Responsive:** Mở DevTools trên trình duyệt, kiểm tra giao diện trên màn hình iPhone/Android để đảm bảo các thẻ và biểu đồ không bị vỡ bố cục.

**Cách test không cần phần cứng:**

- Mở **MQTT Explorer**, tự publish các chỉ số nhiệt độ ngẫu nhiên lên HiveMQ Cloud. Web Dashboard của bạn phải lập tức nhấp nhô biểu đồ.

---

## 3. An toàn, Bảo mật & Quản lý (Thiều Quốc Nam)

**Mục tiêu:** Càn quét điểm số của Chương An toàn & Bảo mật (Lớp 6).

**Nhiệm vụ chi tiết:**

- **Mô hình hóa mối đe dọa (Threat Modeling):** Lập file Word, liệt kê ít nhất 05 kịch bản tấn công (vd: Hack mật khẩu Wi-Fi, bắt trộm gói tin MQTT, giả mạo lệnh tắt quạt, tấn công từ chối dịch vụ DDoS vào Backend) và ghi rõ giải pháp phòng chống của nhóm.
- **Thực nghiệm Wireshark (Bằng chứng thép):** Cài đặt Wireshark. Mở MQTT Explorer kết nối bằng cổng 1883 (không mã hóa) để bắt gói tin thấy rõ mật khẩu. Sau đó đổi sang cổng 8883 (TLS), bắt lại gói tin để chứng minh dữ liệu đã biến thành các ký tự vô nghĩa. Chụp ảnh màn hình đưa vào báo cáo.
- **Kịch bản kiểm thử (Test Cases):** Soạn sẵn một bảng Excel các tình huống cần test (vd: Mất Wi-Fi, Nhiệt độ vượt 45 độ, Nhập sai mật khẩu 3 lần).

**Cách test không cần phần cứng:**

- Việc bắt gói tin Wireshark hoàn toàn có thể thực hiện trên máy tính khi dùng MQTT Explorer giao tiếp với đám mây.
