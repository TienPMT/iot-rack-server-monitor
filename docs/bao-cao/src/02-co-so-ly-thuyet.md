# Cơ sở lý thuyết

## Kiến trúc IoT ba và bốn lớp

Mô hình ba lớp gồm lớp cảm nhận (perception), lớp mạng (network) và lớp ứng dụng (application). Mô hình bốn lớp tách thêm lớp nền tảng (platform) nằm giữa mạng và ứng dụng. Lớp này nhận dữ liệu từ thiết bị, lưu trữ, xử lý và cung cấp lại cho ứng dụng.

Hệ thống của nhóm theo mô hình bốn lớp. Lớp cảm nhận gồm ESP32 (vi điều khiển, MCU) đọc DHT22, cảm biến mưa và đóng cắt relay. Lớp mạng là Wi-Fi cùng MQTT trên TLS. Lớp nền tảng gồm broker EMQX Cloud, backend Node.js trên AWS EC2 và cơ sở dữ liệu MongoDB Atlas. Lớp ứng dụng là trang web dashboard. Bảng ánh xạ chi tiết nằm ở Phụ lục G.1. Cách chia lớp cho phép thay mỗi lớp độc lập, ví dụ đổi cảm biến mà không sửa backend, miễn là bản tin đúng định dạng.

## Các giao thức sử dụng và lý do chọn

### MQTT, TLS, QoS, retained và LWT

MQTT (Message Queuing Telemetry Transport) là giao thức nhắn tin nhẹ chạy trên TCP, thiết kế cho thiết bị ít tài nguyên và mạng không ổn định. MQTT dùng mô hình publish/subscribe. Thiết bị gửi bản tin gắn với một topic (chuỗi phân cấp như `rack01/telemetry`) lên máy trung gian gọi là broker. Bên nào subscribe topic đó thì nhận bản tin từ broker. Nhờ vậy một bản telemetry của ESP32 được backend và dashboard nhận cùng lúc mà ESP32 chỉ gửi một lần. So với HTTP, MQTT có sẵn việc đẩy dữ liệu xuống thiết bị, phát hiện thiết bị chết (LWT) và khôi phục trạng thái (retained). HTTP vẫn dùng cho API đăng nhập, lịch sử và cấu hình. Phụ lục G.2 so sánh hai giao thức.

QoS (Quality of Service) là mức đảm bảo chuyển tin giữa hai đầu, trình bày ở Bảng 2.1.

Bảng 2.1: Ba mức QoS của MQTT và cách nhóm sử dụng

| Mức | Ý nghĩa | Chi phí | Nhóm dùng cho |
|---|---|---|---|
| 0 | Gửi tối đa một lần, không xác nhận, có thể mất | Thấp nhất | Telemetry và ack của ESP32 |
| 1 | Gửi ít nhất một lần, có xác nhận, có thể trùng | Vừa | Lệnh điều khiển, LWT |
| 2 | Gửi đúng một lần, bắt tay bốn bước | Cao nhất | Không dùng |

Telemetry gửi mỗi 5 giây, mất một mẫu thì mẫu sau thay, nên QoS 0 là đủ. Lệnh điều khiển dùng QoS 1. Nhóm không dùng QoS 2 vì đặt quạt thành ON hai lần cho cùng kết quả như một lần, nên nhận trùng không gây hại. Thư viện PubSubClient trên ESP32 chỉ publish được ở QoS 0.

Retained message là bản tin broker giữ lại làm giá trị cuối của topic, client subscribe sau đó nhận ngay. Backend gửi lệnh điều khiển kèm cờ retained, nên ESP32 nối lại sẽ nhận lại lệnh cuối cùng. LWT (Last Will and Testament) là bản tin "di chúc" client đăng ký với broker lúc kết nối. Nếu client biến mất mà không ngắt kết nối đúng cách, broker phát bản tin này thay cho nó. Việc phát hiện dựa trên keepalive: broker không thấy gói ping nào trong một khoảng thời gian thì coi là mất kết nối. Nhóm dùng giá trị keepalive mặc định của thư viện.

TLS (Transport Layer Security) mã hóa đường truyền và xác thực máy chủ. MQTT thuần ở cổng 1883 gửi dữ liệu dạng chữ thường, còn hệ thống của nhóm dùng MQTT trên TLS ở cổng 8883 và trình duyệt dùng WSS (WebSocket Secure) ở cổng 8084. Một hạn chế thật là firmware đang gọi `setInsecure()`. Kênh vẫn được mã hóa nhưng ESP32 không kiểm tra chứng chỉ của broker, nên còn nguy cơ tấn công xen giữa (man-in-the-middle). Nhóm ghi nhận điểm này ở phần hạn chế.

### REST và JWT

REST (Representational State Transfer) là kiểu thiết kế API trên HTTP. Mỗi tài nguyên có một đường dẫn, hành động thể hiện qua phương thức GET, POST, PUT. Máy chủ không giữ trạng thái phiên, dữ liệu trao đổi ở dạng JSON. Danh sách API của hệ thống nằm ở chương 3.

Xác thực dùng JWT (JSON Web Token). Khi đăng nhập đúng, máy chủ ký một token chứa mã người dùng và vai trò (role), hạn 1 giờ. Client gửi token trong tiêu đề `Authorization: Bearer <token>`, máy chủ chỉ kiểm tra chữ ký. Người dùng thường chỉ xem, quản trị viên (admin) mới được đổi luật và điều khiển tay. Mật khẩu được băm bằng bcrypt, một thuật toán cố ý chạy chậm và thêm giá trị ngẫu nhiên (salt) cho mỗi mật khẩu. Nhóm dùng hệ số salt 10 và giới hạn đăng nhập sai quá 5 lần trong 15 phút (mã 429).

Cách làm này có đánh đổi. Vì máy chủ không lưu phiên nên không thu hồi được token trước khi hết hạn. Bộ đếm đăng nhập sai nằm trong bộ nhớ, nên mất khi khởi động lại và không dùng chung được nếu chạy nhiều tiến trình. Với quy mô một máy chủ, nhóm chấp nhận cả hai hạn chế.

<!-- owner: tuan -->
### WebSocket

[Tuấn viết: WebSocket là gì, vì sao trình duyệt không nói MQTT trực tiếp được mà cần MQTT over WSS (cổng 8084), thư viện client dùng ở dashboard, hạn chế khi để trình duyệt nối thẳng broker. Khoảng 1 trang.]

## Nền tảng sử dụng

Hình 2.1 cho thấy các nền tảng nhóm dùng và cách chúng nối với nhau. Bảng 2.2 tóm tắt lý do chọn và đánh đổi của từng nền tảng. Số liệu chi tiết về gói dịch vụ nằm ở Phụ lục G.3.

![Hình 2.1: Sơ đồ triển khai các nền tảng của hệ thống](trien-khai.png)

Bảng 2.2: Lý do chọn và đánh đổi của các nền tảng

| Nền tảng | Lý do chọn | Đánh đổi |
|---|---|---|
| EMQX Cloud | Không phải vận hành broker, có sẵn TLS và WSS | Phụ thuộc bên ngoài, giới hạn gói miễn phí |
| AWS EC2, Caddy, systemd | HTTPS tự động, tự khởi động lại, cùng vùng với các dịch vụ khác | Tốn chi phí chạy liên tục, một máy một vùng |
| MongoDB Atlas | Dữ liệu dạng JSON, có TTL index, gói miễn phí | Giới hạn dung lượng gói M0, cần mở truy cập cho EC2 |

EMQX Cloud là broker MQTT vận hành sẵn. Nhóm dùng gói Serverless (EMQX v5) ở khu vực châu Á Thái Bình Dương, hạn mức chi tiêu 0 USD nên chỉ dùng phần miễn phí. Theo tính toán của nhóm, 3 phiên kết nối chạy liên tục cả tháng tốn khoảng 129.600 session-minutes, tức khoảng 13% phần miễn phí.

AWS EC2 là máy ảo chạy backend Node.js, loại `t3.micro` đặt tại Singapore cùng vùng với broker và cơ sở dữ liệu. Backend chạy dưới systemd nên tự khởi động lại khi lỗi. Phía trước là Caddy, một reverse proxy tự xin và gia hạn chứng chỉ HTTPS. Cổng 3000 của backend không mở ra ngoài, mọi yêu cầu đi qua Caddy ở cổng 443. Chi phí khoảng 10 USD mỗi tháng theo tính toán của nhóm, và chỉ có một máy ở một vùng.

MongoDB Atlas là dịch vụ MongoDB trên đám mây, nhóm dùng gói M0 miễn phí. Dữ liệu dạng tài liệu JSON khớp với bản tin MQTT nên ít phải chuyển đổi. Điểm quan trọng nhất là TTL index (Time To Live). MongoDB tự xóa tài liệu cũ sau một thời gian cấu hình, nên không cần viết tác vụ dọn dữ liệu. Nhóm dùng 90 ngày cho số đo và 30 ngày cho mẫu độ trễ. Gói M0 giới hạn dung lượng 512 MB. Cơ sở dữ liệu chuỗi thời gian như InfluxDB hay TimescaleDB nén tốt hơn, nhưng nhóm không chọn vì khối lượng còn nhỏ, khoảng 17 280 bản ghi mỗi ngày.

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
