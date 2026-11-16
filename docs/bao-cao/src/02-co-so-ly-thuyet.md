# Cơ sở lý thuyết

## Kiến trúc IoT ba và bốn lớp

Mô hình ba lớp gồm lớp cảm nhận (perception), lớp mạng (network) và lớp ứng dụng (application). Mô hình bốn lớp tách thêm lớp nền tảng (platform) giữa mạng và ứng dụng, làm nhiệm vụ nhận dữ liệu từ thiết bị, lưu trữ, xử lý và cung cấp lại cho ứng dụng.

Hệ thống của nhóm theo mô hình bốn lớp. Lớp cảm nhận gồm ESP32 (vi điều khiển, MCU) đọc DHT22, cảm biến mưa và đóng cắt relay. Lớp mạng là Wi-Fi cùng MQTT trên TLS. Lớp nền tảng gồm broker EMQX Cloud, backend Node.js trên AWS EC2 và MongoDB Atlas. Lớp ứng dụng là trang web dashboard. Cách chia lớp cho phép thay mỗi lớp độc lập, ví dụ đổi cảm biến mà không sửa backend. Bảng ánh xạ chi tiết nằm ở Phụ lục G.1.

## Các giao thức sử dụng và lý do chọn

### MQTT, TLS, QoS, retained và LWT

MQTT (Message Queuing Telemetry Transport) là giao thức nhắn tin nhẹ chạy trên TCP, thiết kế cho thiết bị ít tài nguyên và mạng không ổn định. Thiết bị publish bản tin gắn với một topic (chuỗi phân cấp như `rack01/telemetry`) lên broker, bên nào subscribe topic đó thì nhận bản tin. Nhờ vậy một bản telemetry được backend và dashboard nhận cùng lúc mà ESP32 chỉ gửi một lần. So với HTTP, MQTT có sẵn việc đẩy dữ liệu xuống thiết bị, phát hiện thiết bị chết và khôi phục trạng thái. HTTP vẫn dùng cho API đăng nhập, lịch sử và cấu hình. Phụ lục G.2 so sánh hai giao thức.

QoS (Quality of Service) là mức đảm bảo chuyển tin: mức 0 gửi tối đa một lần, mức 1 ít nhất một lần, mức 2 đúng một lần (Bảng G.8 ở Phụ lục G.14). Telemetry gửi mỗi 5 giây, mất một mẫu thì mẫu sau thay, nên dùng QoS 0. Lệnh điều khiển dùng QoS 1. Nhóm không dùng QoS 2 vì đặt quạt thành ON hai lần cho cùng kết quả như một lần. Thư viện PubSubClient trên ESP32 chỉ publish được ở QoS 0.

Retained message là bản tin broker giữ lại làm giá trị cuối của topic. Backend gửi lệnh điều khiển kèm cờ retained, nên ESP32 nối lại nhận ngay lệnh cuối. LWT (Last Will and Testament) là bản tin "di chúc" client đăng ký với broker lúc kết nối. Nếu client biến mất mà không ngắt đúng cách, broker phát bản tin này thay cho nó. Việc phát hiện dựa trên keepalive, nhóm dùng giá trị mặc định của thư viện.

TLS (Transport Layer Security) mã hóa đường truyền và xác thực máy chủ. Hệ thống dùng MQTT trên TLS ở cổng 8883, còn trình duyệt dùng WSS (WebSocket Secure) ở cổng 8084. Một hạn chế thật là firmware đang gọi `setInsecure()`: kênh vẫn mã hóa nhưng ESP32 không kiểm tra chứng chỉ broker, nên còn nguy cơ tấn công xen giữa (man-in-the-middle).

### REST và JWT

REST (Representational State Transfer) là kiểu thiết kế API trên HTTP. Mỗi tài nguyên có một đường dẫn, hành động thể hiện qua phương thức GET, POST, PUT, dữ liệu trao đổi ở dạng JSON. Danh sách API nằm ở chương 3.

Xác thực dùng JWT (JSON Web Token). Khi đăng nhập đúng, máy chủ ký một token chứa mã người dùng và vai trò (role), hạn 1 giờ. Client gửi token trong tiêu đề `Authorization: Bearer <token>`. Người dùng thường chỉ xem, quản trị viên (admin) mới được đổi luật và điều khiển tay. Mật khẩu được băm bằng bcrypt, thuật toán cố ý chạy chậm và thêm giá trị ngẫu nhiên (salt) cho mỗi mật khẩu, hệ số salt 10. Đăng nhập sai quá 5 lần trong 15 phút bị chặn (mã 429). Đánh đổi của cách làm này nằm ở Phụ lục G.14.

<!-- owner: tuan -->
### WebSocket

[Tuấn viết: WebSocket là gì, vì sao trình duyệt không nói MQTT trực tiếp được mà cần MQTT over WSS (cổng 8084), thư viện client dùng ở dashboard, hạn chế khi để trình duyệt nối thẳng broker. Khoảng 1 trang.]

## Nền tảng sử dụng

Hình 2.1 cho thấy các nền tảng nhóm dùng và cách chúng nối với nhau. Bảng 2.1 tóm tắt lý do chọn và đánh đổi của từng nền tảng. Số liệu chi tiết về gói dịch vụ nằm ở Phụ lục G.3.

![Hình 2.1: Sơ đồ triển khai các nền tảng của hệ thống](trien-khai.png)

Bảng 2.1: Lý do chọn và đánh đổi của các nền tảng

| Nền tảng | Lý do chọn | Đánh đổi |
|---|---|---|
| EMQX Cloud | Không phải vận hành broker, có sẵn TLS và WSS | Phụ thuộc bên ngoài, giới hạn gói miễn phí |
| AWS EC2, Caddy, systemd | HTTPS tự động, tự khởi động lại, cùng vùng với các dịch vụ khác | Tốn chi phí chạy liên tục, một máy một vùng |
| MongoDB Atlas | Dữ liệu dạng JSON, có TTL index, gói miễn phí | Giới hạn dung lượng gói M0, cần mở truy cập cho EC2 |

EMQX Cloud là broker MQTT vận hành sẵn, nhóm dùng gói Serverless với hạn mức chi tiêu 0 USD. AWS EC2 `t3.micro` ở Singapore chạy backend dưới systemd, phía trước là Caddy tự cấp chứng chỉ HTTPS. MongoDB Atlas gói M0 lưu dữ liệu dạng JSON khớp với bản tin MQTT, và TTL index (Time To Live) tự xóa dữ liệu cũ nên không cần tác vụ dọn dữ liệu. Chi tiết từng nền tảng, kể cả cơ sở dữ liệu chuỗi thời gian (InfluxDB, TimescaleDB) mà nhóm không chọn, nằm ở Phụ lục G.3.

<!-- owner: tien -->
## Đặc tả linh kiện chính

### ESP32

[Tiến viết: thông số trích từ datasheet, chân sử dụng.]

### Cảm biến nhiệt độ và độ ẩm DHT22

[Tiến viết: dải đo, sai số, chu kỳ đọc tối thiểu, trích datasheet.]

### Cảm biến mưa và nước

[Tiến viết: nguyên lý, ngõ ra số DO và ngõ ra tương tự, ngưỡng.]

### Module relay

[Tiến viết: mức kích, điện áp, dòng tải, lưu ý an toàn.]

### Nguồn 12 V và mạch giảm áp LM2596

[Tiến viết: thông số và sơ đồ cấp nguồn.]
