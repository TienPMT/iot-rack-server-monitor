# Phân tích và thiết kế

## Yêu cầu chức năng và phi chức năng

Nhóm xây dựng hệ thống giám sát và điều khiển môi trường cho một tủ rack máy chủ. Hệ thống phải đo nhiệt độ, độ ẩm và phát hiện rò nước. Khi vượt ngưỡng, hệ thống phải tự bật quạt hoặc còi báo. Người quản trị phải xem được dữ liệu từ xa và can thiệp được khi cần. Từ mục tiêu đó, nhóm chia yêu cầu thành hai nhóm là chức năng và phi chức năng.

Yêu cầu chức năng mô tả hệ thống làm gì. Bảng 3.1 liệt kê các yêu cầu, mã FR để tiện đối chiếu ở chương kiểm thử.

Bảng 3.1: Yêu cầu chức năng

| Mã | Yêu cầu | Thành phần đảm nhận |
|---|---|---|
| FR1 | Đo nhiệt độ, độ ẩm và trạng thái rò nước, gửi lên cloud mỗi 5 giây | ESP32 |
| FR2 | Kiểm tra bản tin đo: sai kiểu hoặc ngoài dải thì loại bỏ, không lưu | Backend |
| FR3 | Lưu mọi bản tin hợp lệ vào cơ sở dữ liệu kèm thời gian | Backend, MongoDB |
| FR4 | Tự quyết định bật quạt, bật còi, cắt nguồn theo bốn luật cấu hình được | Rule engine |
| FR5 | Gửi lệnh điều khiển tới thiết bị và nhận xác nhận (ack), đo độ trễ từng lệnh | Backend, ESP32 |
| FR6 | Cho quản trị viên đổi ngưỡng, bật tắt từng luật và chọn chế độ auto hoặc manual | REST API |
| FR7 | Cho quản trị viên điều khiển tay quạt và còi khi ở chế độ manual | REST API |
| FR8 | Hiển thị số đo thời gian thực và lịch sử 1 giờ, 24 giờ, 7 ngày | Dashboard, REST API |
| FR9 | Hiển thị trạng thái online hoặc offline của thiết bị và thời gian mất kết nối | Backend, REST API |
| FR10 | Đăng ký, đăng nhập, phân quyền hai vai trò user và admin | REST API |
| FR11 | Khi thiết bị mất kết nối lâu, tự đóng cắt relay theo luật dự phòng tại chỗ | Firmware |

Yêu cầu phi chức năng mô tả hệ thống làm tốt đến mức nào. Nhóm chỉ ghi con số khi con số đó có trong mã nguồn hoặc cấu hình. Các chỉ tiêu cần đo thực tế được để trống và sẽ điền ở chương kiểm thử.

Bảng 3.2: Yêu cầu phi chức năng

| Nhóm | Yêu cầu | Cách đáp ứng hoặc chỉ tiêu |
|---|---|---|
| Độ trễ | Lệnh điều khiển tới relay đủ nhanh để quạt kịp chạy | Đo từ lúc backend gửi đến lúc nhận ack, thống kê p50, p95 và số lệnh mất. Chỉ tiêu: p95 dưới 2 giây. Kết quả đo ở chương 6 |
| Độ sẵn sàng | Backend tự chạy lại khi lỗi, thiết bị vẫn an toàn khi mất mạng | Dịch vụ systemd khởi động lại sau 5 giây. Firmware dùng luật dự phòng sau 30 giây mất MQTT. Chỉ tiêu thời gian hoạt động: [điền sau: tỉ lệ uptime đo được] |
| Bảo mật | Dữ liệu truyền được mã hóa, thao tác ghi cần quyền admin | MQTT trên TLS, HTTPS, mật khẩu băm bcrypt, JWT hết hạn sau 1 giờ, giới hạn đăng nhập sai 5 lần trong 15 phút |
| Lưu trữ | Dữ liệu đủ lâu cho báo cáo nhưng không phình mãi | TTL 90 ngày cho số đo, 30 ngày cho mẫu độ trễ và sự kiện thiết bị |
| Chi phí | Chạy được bằng gói miễn phí hoặc rẻ | EMQX Cloud, MongoDB Atlas M0 dùng gói miễn phí. Máy EC2 khoảng 10 USD mỗi tháng theo tính toán của nhóm. Tổng chi phí hệ thống: [điền sau: tổng chi phí từ bảng BOM của Tiến] |
| Khả năng mở rộng | Thêm luật hoặc thêm cảm biến không phải viết lại | Luật nằm trong một hàm thuần, ngưỡng lưu trong cơ sở dữ liệu. Hệ thống hiện chỉ phục vụ một tủ rack |

## Sơ đồ khối hệ thống

Hình 3.1 cho thấy năm khối chính và cách chúng nối với nhau. Khối thứ nhất là tủ rack, gồm ESP32 nối cảm biến DHT22, cảm biến mưa và nước, cùng một relay đóng cắt quạt hoặc đèn còi 12 V. ESP32 đọc cảm biến, gửi số đo và nhận lệnh điều khiển.

Khối thứ hai là broker EMQX Cloud. Broker nhận bản tin từ ESP32 qua MQTT trên TLS (cổng 8883) và chuyển cho các bên đăng ký nhận. Trình duyệt cũng đăng ký nhận số đo trực tiếp từ broker qua WSS (cổng 8084), nên dữ liệu thời gian thực không đi qua backend.

Khối thứ ba là backend Node.js chạy trên máy EC2 sau Caddy. Backend đăng ký nhận số đo, ack và trạng thái từ broker. Mỗi bản tin hợp lệ được lưu rồi đưa vào rule engine. Backend còn cung cấp REST API và phục vụ luôn các tệp giao diện tĩnh.

Khối thứ tư là MongoDB Atlas, nơi lưu số đo, cấu hình luật, mẫu độ trễ, sự kiện thiết bị và tài khoản. Khối thứ năm là trình duyệt của người dùng. Trình duyệt gọi REST API qua HTTPS để đăng nhập, xem lịch sử và gửi lệnh. Cổng 3000 của backend không mở ra ngoài, mọi truy cập đi qua Caddy.

![Hình 3.1: Sơ đồ khối hệ thống](so-do-khoi.png)

## Ca sử dụng

Hệ thống có ba tác nhân. Người dùng (user) xem dữ liệu. Quản trị viên (admin) có mọi quyền của người dùng và thêm quyền thay đổi cấu hình, điều khiển tay. Thiết bị ESP32 là tác nhân phi con người, nó gửi số đo, nhận lệnh và báo trạng thái. Hình 3.2 tóm tắt các ca sử dụng.

![Hình 3.2: Sơ đồ use case](use-case.png)

Nhóm người dùng có bảy ca sử dụng: đăng ký, đăng nhập, xem số đo thời gian thực, xem lịch sử, xem cấu hình luật, xem độ trễ lệnh và xem trạng thái thiết bị. Các ca xem dữ liệu đều cần đăng nhập. Quản trị viên có thêm hai ca: chỉnh ngưỡng, bật tắt luật, chọn chế độ, và điều khiển quạt, còi bằng tay. Hai ca này bị chặn ở phía server nếu tài khoản không phải admin.

Thiết bị có ba ca. Ca gửi telemetry chạy mỗi 5 giây. Ca nhận lệnh gồm đóng cắt relay rồi gửi ack. Ca báo trạng thái đưa tin online khi kết nối và để broker phát tin offline khi mất kết nối.

<!-- owner: tien -->
## Sơ đồ nguyên lý mạch

[Tiến viết: sơ đồ nối ESP32, DHT22, cảm biến mưa, relay, nguồn LM2596 và bảng gán chân GPIO. Có hình nguyên lý kèm một đoạn giải thích.]

<!-- owner: tri -->
## Sơ đồ luồng dữ liệu

### Luồng telemetry, rule và điều khiển

Hình 3.3 mô tả một vòng xử lý bình thường. ESP32 gửi bản tin `{temperature, humidity, water_leak}` lên topic `rack01/telemetry` mỗi 5 giây. Backend nhận bản tin và kiểm tra trước tiên. Nhiệt độ phải là số trong khoảng -40 đến 80 độ C, độ ẩm trong khoảng 0 đến 100 phần trăm, `water_leak` phải là giá trị boolean. Các giới hạn này lấy từ dải đo trong datasheet của DHT22. Bản tin sai bị bỏ, chỉ ghi một dòng cảnh báo vào log và không đi tiếp.

Bản tin hợp lệ được lưu vào collection `SensorData`, sau đó đưa vào rule engine. Rule engine đọc cấu hình luật hiện hành rồi tính ra bộ ba lệnh `fan`, `alarm`, `power`. Backend chỉ publish khi bộ lệnh khác bộ lệnh đã gửi gần nhất. Mỗi lệnh gắn một `cmd_id` ngẫu nhiên và thời điểm gửi `sent_at`. Backend ghi trước một mẫu độ trễ cho `cmd_id` này rồi mới publish lên `rack01/control`.

ESP32 nhận lệnh, đặt relay rồi gửi ack lên `rack01/ack` kèm đúng `cmd_id`. Backend nhận ack và điền thời điểm nhận, từ đó tính độ trễ bằng hiệu hai mốc thời gian. Song song với vòng này, trình duyệt nhận số đo thời gian thực trực tiếp từ broker qua WSS.

![Hình 3.3: Luồng telemetry, rule engine, điều khiển và ack](seq-telemetry.png)

Vì chỉ publish khi lệnh đổi, ack và mẫu độ trễ chỉ xuất hiện khi trạng thái điều khiển thay đổi. Với số đo đứng yên, hệ thống không gửi lệnh lặp lại và không tốn băng thông.

### Luồng khi mất kết nối

Hình 3.4 mô tả điều gì xảy ra khi ESP32 mất mạng. Lúc kết nối, ESP32 đăng ký một LWT (Last Will and Testament, tin di chúc) với nội dung `offline`, QoS 1, cờ retained bật. Ngay sau khi kết nối thành công, ESP32 tự publish `online` lên cùng topic `rack01/status` cũng với retained. Nếu thiết bị mất kết nối mà không báo trước, broker tự phát tin `offline` thay cho thiết bị. Nhờ cờ retained, bất kỳ bên nào đăng ký sau cũng thấy ngay trạng thái mới nhất.

Backend nhận tin trạng thái và lưu thành một sự kiện. Sự kiện trùng với trạng thái liền trước bị bỏ qua. Khi thiết bị nối lại, sự kiện `online` mang thêm trường `offline_duration_ms`, bằng khoảng thời gian từ lúc `offline` đến lúc `online`.

Trong lúc mất kết nối, firmware không đứng chờ. Relay luôn tắt khi khởi động. Wi-Fi được thử lại mỗi 10 giây, MQTT mỗi 5 giây. Nếu mất MQTT quá 30 giây, firmware chuyển sang luật dự phòng tại chỗ, trình bày ở mục rule engine. Khi nối lại, broker gửi lại lệnh retained gần nhất, relay làm theo lệnh đó và ESP32 gửi ack.

![Hình 3.4: Luồng khi thiết bị mất kết nối](seq-mat-ket-noi.png)

### Các topic MQTT

Hệ thống dùng bốn topic, chu kỳ gửi telemetry là 5 giây. Bảng 3.3 tóm tắt bên gửi, bên nhận, nội dung và QoS. Cột QoS ghi luôn cờ retained (có giữ hoặc không giữ bản tin cuối trên broker). Telemetry, ack đi từ thiết bị lên cloud, còn lệnh điều khiển đi xuống thiết bị. QoS 0 của telemetry và ack là mức mặc định của thư viện PubSubClient trên firmware vì mã nguồn không đặt mức khác. Một bản tin mất thì 5 giây sau có bản tin mới thay thế. Lệnh điều khiển dùng QoS 1 và retained vì không được phép mất, và thiết bị kết nối lại phải nhận được trạng thái cuối.

Bảng 3.3: Các topic MQTT của hệ thống

| Topic | Bên gửi | Bên nhận | Nội dung | QoS |
|---|---|---|---|---|
| `rack01/telemetry` | ESP32 | Backend, trình duyệt | `temperature`, `humidity`, `water_leak` | 0, không giữ |
| `rack01/control` | Backend | ESP32 | `fan`, `alarm`, `power` (ON hoặc OFF), `cmd_id`, `sent_at` | 1, có giữ |
| `rack01/ack` | ESP32 | Backend | `cmd_id` | 0, không giữ |
| `rack01/status` | ESP32, hoặc broker phát LWT | Backend | chuỗi `online` hoặc `offline` | 1, có giữ |

Bản tin trạng thái là chuỗi thô, không phải JSON. Backend đăng ký ba topic là telemetry, ack và status. Trình duyệt chỉ đăng ký telemetry. Thiết bị dùng định danh `ESP32_Rack01`, backend dùng định danh có phần ngẫu nhiên để không đụng nhau khi chạy lại.

## Rule engine

Rule engine nằm trong `Backend/services/ruleEngine.js`. Phần quyết định là một hàm thuần: nhận số đo và cấu hình, trả về bộ ba lệnh. Cách viết này cho phép kiểm thử mà không cần broker hay cơ sở dữ liệu. Hàm chạy sau mỗi bản tin hợp lệ và dùng phép so sánh lớn hơn hẳn, nên giá trị bằng đúng ngưỡng chưa bị coi là vượt.

Bảng 3.4 liệt kê bốn luật. Mỗi luật có một cờ bật tắt riêng trong cấu hình, và cả bốn cờ mặc định là bật. Hai luật 2 và 3 cùng điều khiển còi, nên còi bật khi một trong hai thỏa. Nếu không luật nào thỏa thì quạt tắt, còi tắt và nguồn bật.

Bảng 3.4: Bốn luật của rule engine

| Luật | Điều kiện | Kết quả | Cờ bật tắt | Ngưỡng mặc định |
|---|---|---|---|---|
| 1 | nhiệt độ lớn hơn `fan_temp_threshold` | `fan` = ON | `fan_rule_enabled` | 45 độ C |
| 2 | `water_leak` là true | `alarm` = ON | `leak_alarm_enabled` | không có |
| 3 | độ ẩm lớn hơn `humidity_alert_threshold` | `alarm` = ON | `humidity_alarm_enabled` | 85 phần trăm |
| 4 | `water_leak` là true và nhiệt độ lớn hơn `critical_temp_threshold` | `power` = OFF | `critical_power_enabled` | 50 độ C |

Cấu hình luật có hai chế độ. Ở chế độ auto, rule engine tự publish lệnh. Ở chế độ manual, hàm quyết định trả về rỗng và rule engine im lặng. Quản trị viên điều khiển bằng `POST /api/control`. API này trả lỗi 409 nếu hệ thống đang ở chế độ auto, vì rule engine chạy lại mỗi 5 giây và sẽ ghi đè lệnh tay. Lệnh tay chỉ nhận `fan` và `alarm`. Trường nào thiếu thì giữ giá trị của lệnh gần nhất.

Nếu publish lỗi, backend xóa bộ nhớ đệm lệnh để lần sau thử gửi lại. Nếu lỗi đến muộn sau khi đã có lệnh mới hơn, backend không xóa, tránh làm mất lệnh mới.

Firmware có luật dự phòng riêng. Khi mất MQTT hơn 30 giây, relay bật nếu nhiệt độ lớn hơn 45 độ C hoặc có rò nước, ngược lại tắt. Nếu DHT22 đọc lỗi thì chỉ xét rò nước. Ngưỡng 45 độ C được ghi cứng trong firmware vì lúc mất mạng thiết bị không lấy được ngưỡng từ backend. Vì vậy nếu admin đổi ngưỡng quạt, hai nơi sẽ lệch nhau cho đến khi nạp lại firmware. Đây là một hạn chế nhóm ghi nhận ở chương 7.

Firmware chỉ có một relay chung. Relay bật khi `fan` hoặc `alarm` là ON, còn `power` bị bỏ qua. Do đó luật 4 chưa có cơ cấu chấp hành thật, và API điều khiển tay cố ý không nhận `power`.

## Thiết kế cơ sở dữ liệu

Hệ thống dùng MongoDB với năm collection, mô tả ở Hình 3.5. Dữ liệu của hệ thống vốn là các bản tin JSON, nên lưu dạng document khớp với payload MQTT. Thêm trường mới như `cmd_id` cũng không cần di chuyển dữ liệu. MongoDB còn có sẵn TTL index để tự xóa dữ liệu cũ, và gói Atlas M0 miễn phí.

Các collection không có khóa ngoại và không dùng populate. Mỗi collection phục vụ một luồng ghi riêng. Liên kết duy nhất là liên kết logic: trường `cmd_id` của mẫu độ trễ trùng với `cmd_id` trong bản tin điều khiển và ack.

![Hình 3.5: Sơ đồ ERD của cơ sở dữ liệu](erd.png)

Bảng 3.5 mô tả vai trò, các trường chính và chỉ mục của từng collection.

Bảng 3.5: Các collection và chỉ mục

| Collection | Vai trò | Trường chính | Chỉ mục |
|---|---|---|---|
| `User` | Tài khoản | `username`, `password` (băm bcrypt), `role` (admin hoặc user, mặc định user) | `username` duy nhất |
| `SensorData` | Số đo | `temperature`, `humidity`, `water_leak`, `timestamp` | TTL 90 ngày trên `timestamp` |
| `RuleConfig` | Cấu hình luật | ba ngưỡng, bốn cờ bật tắt, `mode`, `singleton` | `singleton` duy nhất (partial) |
| `LatencySample` | Mẫu độ trễ của mỗi lệnh | `cmd_id`, `source` (auto hoặc manual), `sent_at`, `acked_at`, `latency_ms` | `cmd_id` duy nhất, TTL 30 ngày trên `created_at` |
| `DeviceStatusEvent` | Sự kiện online hoặc offline | `status`, `at`, `offline_duration_ms` | TTL 30 ngày trên `created_at` |

### Chiến lược lưu trữ

Firmware gửi một bản tin mỗi 5 giây, tức 12 bản tin mỗi phút và 17 280 bản tin mỗi ngày. Mẫu được lưu thẳng, không tiền xử lý. Nếu thiết bị chạy liên tục suốt 90 ngày, collection `SensorData` đạt khoảng 1,56 triệu document. Đây là số tính từ chu kỳ gửi, chưa phải số đo thực tế.

Số đo giữ 90 ngày. Lý do ghi ngay trong mã nguồn: dữ liệu nhập từ tháng 10 phải còn đến buổi bảo vệ. Mẫu độ trễ và sự kiện thiết bị chỉ giữ 30 ngày vì chỉ dùng để thống kê gần đây. Tài khoản và cấu hình luật không có TTL.

Lịch sử dài nếu trả hết sẽ làm biểu đồ chậm. API lịch sử vì vậy giới hạn mỗi lần trả tối đa 500 điểm. Backend đếm số bản ghi trong cửa sổ thời gian được chọn. Nếu không quá 500, backend trả nguyên bản ghi. Nếu quá 500, backend gom theo khoảng thời gian bằng `aggregate`. Kích thước mỗi khoảng bằng độ dài cửa sổ chia cho 499, làm tròn lên, tính bằng mili giây. Chia cho 499 thay vì 500 vì các khoảng căn theo mốc thời gian chuẩn nên khoảng đầu có thể bị cắt thêm một khoảng. Trong mỗi khoảng, nhiệt độ và độ ẩm lấy trung bình làm tròn đến 0,1. Trạng thái rò nước lấy giá trị lớn nhất, nghĩa là chỉ cần một lần rò trong khoảng thì cả khoảng báo rò. Nhờ vậy sự kiện rò ngắn không bị san phẳng mất.

`RuleConfig` được thiết kế là singleton, nghĩa là cả hệ thống chỉ có đúng một document. Trường `singleton` luôn mang giá trị cố định và có chỉ mục duy nhất. Chỉ mục này là partial, chỉ áp dụng cho document có trường đó, để document cũ tạo trước khi có trường này không làm hỏng việc tạo chỉ mục. Backend tạo cấu hình bằng upsert. Nếu hai yêu cầu cùng tạo, bên thua nhận lỗi trùng khóa rồi đọc lại bản đã được tạo.

Nhóm cũng cân nhắc cơ sở dữ liệu chuỗi thời gian như InfluxDB hoặc TimescaleDB. Loại này nén và gom theo thời gian hiệu quả hơn. Nhóm vẫn chọn MongoDB thường vì cùng một cơ sở dữ liệu lưu được cả tài khoản và cấu hình, và lượng dữ liệu của một tủ rack còn nhỏ. Đây là điểm có thể cải tiến.

## Thiết kế API

Backend cung cấp chín endpoint dưới tiền tố `/api`, trình bày ở Bảng 3.6. Xác thực dùng header `Authorization: Bearer <JWT>`. Token chứa mã người dùng và vai trò, hết hạn sau 1 giờ. Cột quyền có ba mức: không cần đăng nhập, cần token hợp lệ (JWT), và cần token của tài khoản admin.

Bảng 3.6: Danh sách REST API

| HTTP | Đường dẫn | Quyền | Mục đích |
|---|---|---|---|
| POST | `/api/register` | không | Đăng ký tài khoản. Vai trò luôn là user, trường `role` gửi lên bị bỏ qua |
| POST | `/api/login` | không, có giới hạn đăng nhập sai | Đăng nhập, trả token và vai trò |
| GET | `/api/health` | không | Kiểm tra backend còn chạy |
| GET | `/api/history` | JWT | Lịch sử số đo, tham số `range` là 1h, 24h hoặc 7d. Không có `range` thì trả 50 bản ghi mới nhất |
| GET | `/api/rules` | JWT | Đọc cấu hình luật hiện hành |
| PUT | `/api/rules` | admin | Cập nhật một phần cấu hình luật |
| POST | `/api/control` | admin | Điều khiển tay quạt và còi, chỉ ở chế độ manual |
| GET | `/api/metrics/latency` | JWT | Thống kê độ trễ: số mẫu, trung bình, p50, p95, lớn nhất, số lệnh mất |
| GET | `/api/device/status` | JWT | Trạng thái thiết bị và tối đa 10 sự kiện gần nhất |

Đặc tả đầy đủ của chín endpoint nằm ở `docs/api/openapi.json` theo chuẩn OpenAPI 3 và được một test tự động đối chiếu với các route của backend.

Các endpoint ghi kiểm tra đầu vào ở biên. `PUT /api/rules` chỉ nhận ba ngưỡng là số trong khoảng 0 đến 100, bốn cờ boolean và chế độ auto hoặc manual. Trường lạ bị từ chối để lỗi gõ sai tên không bị bỏ qua âm thầm. Ngưỡng quạt phải nhỏ hơn ngưỡng nguy hiểm, kiểm tra sau khi gộp phần cập nhật với cấu hình hiện có. `POST /api/control` chỉ nhận `fan` và `alarm`, mỗi trường đúng một trong hai giá trị ON hoặc OFF. Tham số `range` của lịch sử chỉ nhận chuỗi nằm trong ba giá trị cho phép.

Mã lỗi theo quy ước thông thường. Mã 400 báo dữ liệu sai, 401 báo thiếu hoặc sai token, 403 báo không đủ quyền. Mã 409 báo điều khiển tay lúc đang ở chế độ auto. Mã 429 báo đăng nhập sai quá 5 lần trong 15 phút, tính theo cặp nguồn truy cập và tên đăng nhập. Mã 503 báo backend chưa kết nối được MQTT. Bộ đếm đăng nhập sai nằm trong bộ nhớ nên mất khi khởi động lại.

Chỉ số `lost` của độ trễ là số lệnh chưa có ack sau hơn 10 giây. Các phân vị p50 và p95 là giá trị mà 50 phần trăm và 95 phần trăm số lệnh có độ trễ không vượt quá.

<!-- owner: tuan -->
## Thiết kế giao diện

[Tuấn viết: các màn hình dashboard, đăng nhập, quản trị, luồng thao tác và hình wireframe hoặc ảnh chụp, kèm bảng map màn hình với API ở Bảng 3.6.]
