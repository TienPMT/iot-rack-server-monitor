# Cơ sở lý thuyết

## Kiến trúc IoT ba và bốn lớp

Một hệ thống IoT thường được chia thành các lớp để mỗi lớp lo một việc. Mô hình ba lớp gồm lớp cảm nhận (perception), lớp mạng (network) và lớp ứng dụng (application). Mô hình bốn lớp tách thêm lớp nền tảng (platform hay middleware) nằm giữa mạng và ứng dụng. Lớp này nhận dữ liệu từ thiết bị, lưu trữ, xử lý và cung cấp lại cho ứng dụng.

Hệ thống của nhóm theo mô hình bốn lớp. Lớp cảm nhận gồm ESP32 (vi điều khiển, MCU) đọc cảm biến DHT22 và cảm biến mưa, rồi đóng cắt relay. Lớp mạng là Wi-Fi từ ESP32 ra Internet, cùng giao thức MQTT trên TLS. Lớp nền tảng gồm broker EMQX Cloud, backend Node.js trên AWS EC2 và cơ sở dữ liệu MongoDB Atlas. Lớp ứng dụng là trang web dashboard để xem số liệu, xem lịch sử, đổi luật và điều khiển. Bảng 2.1 tóm tắt cách ánh xạ.

Bảng 2.1: Ánh xạ các lớp IoT vào hệ thống của nhóm

| Lớp | Thành phần trong hệ thống | Nhiệm vụ |
|---|---|---|
| Cảm nhận | ESP32, DHT22, cảm biến mưa và nước, relay | Đo nhiệt độ, độ ẩm, phát hiện rò nước và đóng cắt tải |
| Mạng | Wi-Fi, MQTT trên TLS (cổng 8883), WSS (cổng 8084), HTTPS | Đưa dữ liệu và lệnh qua Internet có mã hóa |
| Nền tảng | EMQX Cloud, backend Node.js (rule engine, REST API), MongoDB Atlas | Chuyển tin, kiểm tra dữ liệu, ra quyết định, lưu trữ |
| Ứng dụng | Web dashboard | Hiển thị, xem lịch sử, cấu hình luật, điều khiển tay |

Cách chia lớp này có lợi ở chỗ mỗi lớp thay được độc lập. Ví dụ nhóm có thể đổi cảm biến mà không sửa backend, miễn là bản tin vẫn đúng định dạng.

## Các giao thức sử dụng và lý do chọn

### MQTT, TLS, QoS, retained và LWT

MQTT (Message Queuing Telemetry Transport) là giao thức nhắn tin nhẹ, chạy trên TCP, thiết kế cho thiết bị có tài nguyên thấp và mạng không ổn định. MQTT dùng mô hình publish/subscribe. Thiết bị không gửi thẳng cho nơi nhận mà gửi bản tin lên một máy trung gian gọi là broker. Mỗi bản tin gắn với một topic, là chuỗi phân cấp như `rack01/telemetry`. Bên nào quan tâm thì subscribe vào topic đó và broker chuyển bản tin tới. Nhờ vậy bên gửi và bên nhận không cần biết nhau. Trong hệ thống của nhóm, một bản telemetry của ESP32 được backend và dashboard nhận cùng lúc mà ESP32 chỉ gửi một lần.

QoS (Quality of Service) là mức đảm bảo chuyển tin giữa hai đầu. MQTT có ba mức, trình bày ở Bảng 2.2.

Bảng 2.2: Ba mức QoS của MQTT và cách nhóm sử dụng

| Mức | Ý nghĩa | Chi phí | Nhóm dùng cho |
|---|---|---|---|
| 0 | Gửi tối đa một lần, không xác nhận, có thể mất | Thấp nhất | Telemetry và ack của ESP32 |
| 1 | Gửi ít nhất một lần, có xác nhận, có thể trùng | Vừa | Lệnh điều khiển, LWT |
| 2 | Gửi đúng một lần, bắt tay bốn bước | Cao nhất | Không dùng |

Telemetry gửi mỗi 5 giây, một mẫu bị mất thì mẫu sau sẽ thay, nên QoS 0 là đủ và tiết kiệm. Lệnh điều khiển quan trọng hơn vì liên quan đến quạt và còi, nên backend gửi với QoS 1. Nhóm không dùng QoS 2 vì lệnh có tính lặp lại. Đặt quạt thành ON hai lần cho cùng kết quả như một lần, nên việc nhận trùng không gây hại. Thư viện PubSubClient trên ESP32 chỉ publish được ở QoS 0, đây cũng là lý do telemetry và ack dùng mức này.

Retained message là bản tin mà broker giữ lại làm giá trị cuối cùng của topic. Bất kỳ client nào subscribe sau đó đều nhận ngay bản tin này. Backend gửi lệnh điều khiển kèm cờ retained. Khi ESP32 mất mạng rồi nối lại, nó nhận lại lệnh cuối cùng và đặt relay theo đó, không phải chờ chu kỳ tiếp theo.

LWT (Last Will and Testament) là bản tin "di chúc" mà client đăng ký với broker lúc kết nối. Nếu client biến mất mà không ngắt kết nối đúng cách, broker sẽ phát bản tin này thay cho nó. ESP32 đăng ký LWT với nội dung `offline` trên topic `rack01/status` và khi kết nối xong thì tự gửi `online` lên cùng topic, đều kèm retained. Nhờ vậy backend biết thiết bị sống hay chết mà không cần tự dò. Việc phát hiện dựa trên cơ chế keepalive: client gửi gói ping định kỳ, broker không thấy gói nào trong một khoảng thời gian thì coi là mất kết nối. Nhóm dùng giá trị keepalive mặc định của thư viện.

TLS (Transport Layer Security) mã hóa đường truyền và xác thực máy chủ. MQTT thuần chạy ở cổng 1883 và gửi dữ liệu dạng chữ thường, ai bắt gói tin cũng đọc được tên đăng nhập. Hệ thống của nhóm dùng MQTT trên TLS ở cổng 8883, còn trình duyệt dùng WSS (WebSocket Secure) ở cổng 8084. Một hạn chế thật là firmware đang gọi `setInsecure()`. Kênh vẫn được mã hóa nhưng ESP32 không kiểm tra chứng chỉ của broker, nên về lý thuyết còn nguy cơ tấn công xen giữa (man-in-the-middle). Nhóm ghi nhận điểm này ở phần hạn chế.

Để chọn MQTT cho telemetry, nhóm so sánh với HTTP ở Bảng 2.3.

Bảng 2.3: So sánh MQTT và HTTP cho dữ liệu cảm biến

| Tiêu chí | MQTT | HTTP |
|---|---|---|
| Mô hình | Publish/subscribe, một gửi nhiều nhận | Yêu cầu và phản hồi, một đối một |
| Đẩy dữ liệu từ server xuống thiết bị | Có sẵn, thiết bị giữ kết nối và nhận ngay | Phải hỏi liên tục (polling) |
| Tiêu đề mỗi bản tin | Rất nhỏ | Lớn hơn nhiều |
| Phát hiện thiết bị chết | Có LWT | Phải tự viết cơ chế heartbeat |
| Khôi phục trạng thái | Có retained | Phải tự lưu và truy vấn |
| Độ phổ biến trên trình duyệt | Cần WebSocket | Hỗ trợ trực tiếp |

Với bài toán của nhóm, thiết bị cần nhận lệnh từ cloud và nhiều bên cần xem cùng một luồng dữ liệu, nên MQTT phù hợp hơn. HTTP vẫn được dùng ở nơi nó mạnh, tức là API đăng nhập, lịch sử và cấu hình.

### REST và JWT

REST (Representational State Transfer) là kiểu thiết kế API trên HTTP. Mỗi tài nguyên có một đường dẫn, và hành động được thể hiện qua phương thức: GET để đọc, POST để tạo, PUT để cập nhật. Máy chủ không giữ trạng thái phiên giữa các yêu cầu, mỗi yêu cầu tự mang đủ thông tin. Dữ liệu trao đổi ở dạng JSON. Backend của nhóm cung cấp các API như đăng nhập, lịch sử số đo, cấu hình luật, điều khiển và đo độ trễ. Danh sách đầy đủ nằm ở chương 3.

Xác thực dùng JWT (JSON Web Token). Khi đăng nhập đúng, máy chủ ký một token chứa mã người dùng và vai trò (role), có hạn 1 giờ. Client gửi token này trong tiêu đề `Authorization: Bearer <token>` ở mỗi yêu cầu sau đó. Máy chủ chỉ cần kiểm tra chữ ký, không phải tra bảng phiên. Vai trò quyết định quyền: người dùng thường chỉ xem, còn quản trị viên (admin) mới được đổi luật và điều khiển tay.

Mật khẩu không được lưu nguyên văn mà được băm bằng bcrypt. Bcrypt cố ý chạy chậm và thêm một giá trị ngẫu nhiên (salt) cho mỗi mật khẩu, nên kẻ có bản sao cơ sở dữ liệu cũng khó dò ngược. Nhóm dùng hệ số salt 10. Ngoài ra backend giới hạn số lần đăng nhập sai, quá 5 lần trong 15 phút sẽ trả mã 429.

Cách làm này có đánh đổi. Vì máy chủ không lưu phiên nên không thể thu hồi một token trước khi hết hạn. Bộ đếm đăng nhập sai nằm trong bộ nhớ, nên mất khi khởi động lại và không dùng chung được nếu chạy nhiều tiến trình. Với quy mô một máy chủ, nhóm chấp nhận cả hai hạn chế này.

<!-- owner: tuan -->
### WebSocket

[Tuấn viết: WebSocket là gì, vì sao trình duyệt không nói MQTT trực tiếp được mà cần MQTT over WSS (cổng 8084), thư viện client dùng ở dashboard, hạn chế khi để trình duyệt nối thẳng broker. Khoảng 1 trang.]

## Nền tảng sử dụng

Hình 2.1 cho thấy các nền tảng nhóm dùng và cách chúng nối với nhau.

![Hình 2.1: Sơ đồ triển khai các nền tảng của hệ thống](trien-khai.png)

EMQX Cloud là broker MQTT được vận hành sẵn. Nhóm chọn dịch vụ này thay vì tự dựng broker vì không phải cài đặt, vá lỗi hay tự cấp chứng chỉ TLS, và có sẵn cổng WSS cho trình duyệt. Đánh đổi là phụ thuộc vào nhà cung cấp và bị giới hạn theo gói. Nhóm dùng gói Serverless (EMQX v5) ở khu vực châu Á Thái Bình Dương, với hạn mức chi tiêu 0 USD nên chỉ dùng trong phần miễn phí. Hình 2.2 cho thấy giới hạn của gói và mức sử dụng ngày 16/11/2026. Theo tính toán của nhóm, 3 phiên kết nối chạy liên tục cả tháng tốn khoảng 129.600 session-minutes (tổng số phút các phiên được duy trì), tức khoảng 13% phần miễn phí.

![Hình 2.2: Giới hạn gói EMQX Serverless và mức sử dụng ngày 16/11/2026](emqx-usage.png)

AWS EC2 là máy chủ ảo chạy backend Node.js. Nhóm dùng loại `t3.micro` đặt tại Singapore, cùng vùng với broker và cơ sở dữ liệu để giảm độ trễ. Backend chạy dưới systemd, là trình quản lý dịch vụ của Linux, nên tự khởi động lại khi lỗi hoặc khi máy chủ khởi động. Phía trước backend là Caddy, một máy chủ web đóng vai trò reverse proxy. Caddy tự xin và tự gia hạn chứng chỉ HTTPS miễn phí, nên nhóm không phải cấu hình chứng chỉ thủ công. Cổng 3000 của backend không mở ra ngoài, mọi yêu cầu đều đi qua Caddy ở cổng 443. Đánh đổi là chi phí máy chủ chạy liên tục, khoảng 10 USD mỗi tháng theo tính toán của nhóm, và chỉ có một máy ở một vùng. Trang Billing của AWS ghi chi phí thực tế từ ngày 1 đến 16/11/2026 là 0,32 USD, gồm EC2, VPC và ổ đĩa đi kèm. Nếu máy hoặc vùng này lỗi thì hệ thống ngừng. Máy `t3.micro` chỉ có 1 GB bộ nhớ nên khi cài gói phải thêm vùng swap.

MongoDB Atlas là dịch vụ cơ sở dữ liệu MongoDB trên đám mây, nhóm dùng gói M0 miễn phí. MongoDB lưu dữ liệu dạng tài liệu JSON, khớp với bản tin MQTT nên ít phải chuyển đổi. Thêm trường mới như mã lệnh cũng không cần sửa cấu trúc bảng. Điểm quan trọng nhất là TTL index (Time To Live): MongoDB tự xóa tài liệu cũ sau một thời gian cấu hình, nhóm dùng 90 ngày cho số đo và 30 ngày cho mẫu độ trễ. Nhờ vậy không cần viết tác vụ dọn dữ liệu. Đánh đổi là gói M0 có giới hạn dung lượng (512 MB) và hiệu năng, cụm chỉ có một vùng, và phải cho phép địa chỉ của máy EC2 truy cập. Với dữ liệu chuỗi thời gian lớn hơn, cơ sở dữ liệu chuyên dụng như InfluxDB hay TimescaleDB sẽ nén và gom theo thời gian hiệu quả hơn. Nhóm không chọn vì khối lượng của đề tài còn nhỏ, khoảng 17 280 bản ghi mỗi ngày.

Hình 2.3 cho thấy cụm M0 chạy MongoDB 8.0 dạng bộ bản sao (replica set) 3 nút ở vùng Singapore. Ngày 16/11/2026 dữ liệu chiếm 1,80 MB trên 512 MB.

![Hình 2.3: Cụm MongoDB Atlas M0 và dung lượng đã dùng ngày 16/11/2026](atlas-usage.png)

Bảng 2.4 tóm tắt lý do chọn và đánh đổi của từng nền tảng.

Bảng 2.4: Lý do chọn và đánh đổi của các nền tảng

| Nền tảng | Lý do chọn | Đánh đổi |
|---|---|---|
| EMQX Cloud | Không phải vận hành broker, có sẵn TLS và WSS | Phụ thuộc bên ngoài, giới hạn gói miễn phí |
| AWS EC2, Caddy, systemd | HTTPS tự động, tự khởi động lại, cùng vùng với các dịch vụ khác | Tốn chi phí chạy liên tục, một máy một vùng |
| MongoDB Atlas | Dữ liệu dạng JSON, có TTL index, gói miễn phí | Giới hạn dung lượng gói M0, cần mở truy cập cho EC2 |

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
