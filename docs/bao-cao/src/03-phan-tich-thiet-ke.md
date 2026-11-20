# Phân tích và thiết kế

## Yêu cầu chức năng và phi chức năng

Hệ thống phải đo nhiệt độ, độ ẩm, phát hiện rò nước, tự bật quạt hoặc còi khi vượt ngưỡng và cho quản trị viên xem dữ liệu từ xa. Bảng 3.1 liệt kê yêu cầu chức năng, mã FR để đối chiếu ở chương kiểm thử.

Bảng 3.1: Yêu cầu chức năng

| Mã | Yêu cầu | Thành phần |
|---|---|---|
| FR1 | Đo nhiệt độ, độ ẩm, rò nước, gửi lên cloud mỗi 5 giây | ESP32 |
| FR2 | Loại bản tin đo sai kiểu hoặc ngoài dải, không lưu | Backend |
| FR3 | Lưu bản tin hợp lệ kèm thời gian | Backend, MongoDB |
| FR4 | Tự bật quạt, còi, cắt nguồn theo bốn luật cấu hình được | Rule engine |
| FR5 | Gửi lệnh tới thiết bị, nhận ack, đo độ trễ từng lệnh | Backend, ESP32 |
| FR6 | Admin đổi ngưỡng, bật tắt luật, chọn auto hoặc manual | REST API |
| FR7 | Admin điều khiển tay quạt và còi ở chế độ manual | REST API |
| FR8 | Hiển thị số đo thời gian thực và lịch sử 1 giờ, 24 giờ, 7 ngày | Dashboard, REST API |
| FR9 | Hiển thị online hoặc offline và thời gian mất kết nối | Backend, REST API |
| FR10 | Đăng ký, đăng nhập, phân quyền user và admin | REST API |
| FR11 | Mất kết nối lâu thì tự đóng cắt relay theo luật dự phòng | Firmware |

Bảng 3.2 nêu yêu cầu phi chức năng. Chỉ tiêu cần đo thực tế để trống, điền ở chương kiểm thử.

Bảng 3.2: Yêu cầu phi chức năng

| Nhóm | Yêu cầu và cách đáp ứng hoặc chỉ tiêu |
|---|---|
| Độ trễ | Lệnh tới relay đủ nhanh. Đo từ lúc gửi đến lúc nhận ack: p50, p95, số lệnh mất. Chỉ tiêu p95 dưới 2 giây, kết quả ở chương 6 |
| Độ sẵn sàng | Backend tự chạy lại, thiết bị an toàn khi mất mạng. systemd khởi động lại sau 5 giây. Luật dự phòng sau 30 giây mất MQTT. Chỉ tiêu thời gian hoạt động: [điền sau: tỉ lệ uptime đo được] |
| Bảo mật | Dữ liệu mã hóa, thao tác ghi cần admin. MQTT trên TLS, HTTPS, bcrypt, JWT hết hạn sau 1 giờ, giới hạn đăng nhập sai 5 lần trong 15 phút |
| Lưu trữ | Đủ lâu cho báo cáo, không phình mãi. TTL 90 ngày cho số đo, 30 ngày cho mẫu độ trễ và sự kiện thiết bị |
| Chi phí | Chạy bằng gói miễn phí hoặc rẻ. EMQX Cloud, Atlas M0 miễn phí. EC2 khoảng 10 USD mỗi tháng theo tính toán của nhóm. Tổng chi phí hệ thống: [điền sau: tổng chi phí từ bảng BOM của Tiến] |
| Khả năng mở rộng | Thêm luật hoặc cảm biến không phải viết lại. Luật trong một hàm thuần, ngưỡng lưu trong cơ sở dữ liệu. Hiện chỉ phục vụ một tủ rack |

## Sơ đồ khối hệ thống

Hình 3.1 cho thấy năm khối chính. ESP32 nối DHT22, cảm biến mưa và nước, cùng một relay đóng cắt quạt hoặc đèn còi 12 V. Broker EMQX Cloud nhận bản tin qua MQTT trên TLS (cổng 8883) và chuyển cho các bên đăng ký. Trình duyệt nhận số đo trực tiếp từ broker qua WSS (cổng 8084), nên dữ liệu thời gian thực không đi qua backend.

Backend Node.js trên EC2 sau Caddy nhận số đo, ack và trạng thái từ broker, lưu vào MongoDB Atlas, chạy rule engine và cung cấp REST API. Ca sử dụng của user, admin và thiết bị ở Phụ lục G.4.

![Hình 3.1: Sơ đồ khối hệ thống](so-do-khoi.png)

<!-- owner: tien -->
## Sơ đồ nguyên lý mạch

Hình 3.2 thể hiện sơ đồ nguyên lý toàn mạch và Bảng 3.3 quy định gán chân khớp firmware.

![Hình 3.2: Sơ đồ nguyên lý đấu nối mạch phần cứng giám sát tủ rack](tien-1.png)

Bảng 3.3: Bảng gán chân GPIO và phân phối nguồn của mạch phần cứng

| Khối linh kiện | Chân module | Kết nối tới | Điện áp và vai trò |
|---|---|---|---|
| Hạ áp LM2596S | IN+, IN- / OUT+, OUT- | Nguồn 12 V / Dải +5,0 V, GND | Hạ áp 12 V xuống 5,0 V DC |
| ESP32 NodeMCU | VIN, GND / 3V3 | Dải +5,0 V, GND / Dải +3,3 V | Nhận 5 V, xuất 3,3 V cho cảm biến |
| Cảm biến DHT22 | VCC, DATA, GND | Dải +3,3 V, GPIO 23, GND | Đo nhiệt ẩm 1-Wire chu kỳ 5 giây |
| Cảm biến mưa LM393 | VCC, DO, GND | Dải +3,3 V, GPIO 34, GND | Mức 0 V khi ướt, chân AO để hở |
| Module Relay 5 V | DC+, IN, DC- | Dải +5,0 V, GPIO 26, GND | Nuôi cuộn hút riêng, kích mức cao |
| Tiếp điểm lực Relay | COM, NO | Nguồn +12 V, cực dương quạt và còi | Đóng cắt tải 12 V, chân NC để hở |

Ba miền áp 12 V, 5,0 V và 3,3 V chung GND: relay lấy +5,0 V riêng từ LM2596S tránh sụt áp ESP32, cảm biến dùng +3,3 V đồng mức GPIO, tải 12 V qua cặp COM và NO tự ngắt an toàn và phải tháo 12 V kèm VIN khi cắm USB.

<!-- owner: tri -->
## Sơ đồ luồng dữ liệu

### Luồng telemetry, rule và điều khiển

Hình 3.3 mô tả một vòng xử lý. ESP32 gửi `{temperature, humidity, water_leak}` lên `rack01/telemetry` mỗi 5 giây. Backend loại bản tin sai kiểu hoặc ngoài dải đo của DHT22 (nhiệt độ -40 đến 80 độ C, độ ẩm 0 đến 100 phần trăm), chỉ ghi cảnh báo vào log. Bản tin hợp lệ được lưu vào `SensorData` rồi qua rule engine để tính bộ ba lệnh `fan`, `alarm`, `power`, và chỉ publish khi bộ lệnh khác lần gửi gần nhất. Mỗi lệnh gắn `cmd_id` ngẫu nhiên và `sent_at`, backend ghi trước một mẫu độ trễ rồi publish lên `rack01/control`. ESP32 đặt relay và gửi ack kèm `cmd_id` lên `rack01/ack`, backend tính độ trễ bằng hiệu hai mốc.

![Hình 3.3: Luồng telemetry, rule engine, điều khiển và ack](seq-telemetry.png)

### Luồng khi mất kết nối

ESP32 đăng ký LWT `offline` (QoS 1, retained) lúc kết nối và publish `online` lên `rack01/status` khi nối được. Mất kết nối đột ngột thì broker phát `offline`, backend lưu thành sự kiện và khi `online` trở lại thì ghi `offline_duration_ms`. Mất MQTT quá 30 giây thì firmware dùng luật dự phòng (mục Rule engine), nối lại thì nhận lệnh retained gần nhất. Sơ đồ tuần tự ở Phụ lục G.5.

### Các topic MQTT

Hệ thống dùng bốn topic, bảng đầy đủ ở Bảng G.10 (Phụ lục G.17). `rack01/telemetry` do ESP32 gửi cho backend và trình duyệt (QoS 0, không giữ). `rack01/control` do backend gửi cho ESP32, mang `fan`, `alarm`, `power`, `cmd_id` và `sent_at` (QoS 1, retained). `rack01/ack` do ESP32 gửi `cmd_id` cho backend (QoS 0). `rack01/status` do ESP32 hoặc broker (LWT) phát chuỗi `online` hoặc `offline` (QoS 1, retained). Telemetry và ack dùng QoS 0 vì mất một bản tin thì 5 giây sau có bản tin mới. Lệnh điều khiển không được phép mất và thiết bị nối lại phải nhận được trạng thái cuối, nên dùng QoS 1 và retained.

## Rule engine

Rule engine (`Backend/services/ruleEngine.js`) quyết định bằng một hàm thuần nhận số đo và cấu hình, trả bộ ba lệnh, nên kiểm thử được mà không cần broker hay cơ sở dữ liệu. Giá trị bằng đúng ngưỡng chưa bị coi là vượt. Bảng 3.4 liệt kê bốn luật, mỗi luật có cờ bật tắt riêng, mặc định bật. Luật 2 và 3 cùng điều khiển còi. Không luật nào thỏa thì quạt tắt, còi tắt, nguồn bật.

Bảng 3.4: Bốn luật của rule engine

| Luật | Điều kiện | Kết quả | Cờ bật tắt | Ngưỡng mặc định |
|---|---|---|---|---|
| 1 | nhiệt độ lớn hơn `fan_temp_threshold` | `fan` = ON | `fan_rule_enabled` | 45 độ C |
| 2 | `water_leak` là true | `alarm` = ON | `leak_alarm_enabled` | không có |
| 3 | độ ẩm lớn hơn `humidity_alert_threshold` | `alarm` = ON | `humidity_alarm_enabled` | 85 phần trăm |
| 4 | `water_leak` là true và nhiệt độ lớn hơn `critical_temp_threshold` | `power` = OFF | `critical_power_enabled` | 50 độ C |

Ở chế độ auto, rule engine tự publish lệnh. Ở chế độ manual, admin điều khiển bằng `POST /api/control`, API trả 409 nếu đang auto vì rule engine sẽ ghi đè lệnh tay (Phụ lục G.15).

Firmware có luật dự phòng riêng: khi mất MQTT hơn 30 giây, relay bật nếu nhiệt độ lớn hơn 45 độ C hoặc có rò nước, ngược lại tắt. Ngưỡng 45 độ C ghi cứng vì lúc mất mạng thiết bị không lấy được ngưỡng từ backend, nên lệch với ngưỡng admin đổi (chương 7). Firmware chỉ có một relay, bật khi `fan` hoặc `alarm` là ON và bỏ qua `power`, nên luật 4 chưa có cơ cấu chấp hành thật.

## Thiết kế cơ sở dữ liệu

Hệ thống dùng MongoDB với năm collection (Hình 3.4), lưu dạng document khớp với payload MQTT. Không có khóa ngoại, liên kết duy nhất là logic: `cmd_id` của mẫu độ trễ trùng `cmd_id` trong bản tin điều khiển và ack.

![Hình 3.4: Sơ đồ ERD của cơ sở dữ liệu](erd.png)

Năm collection là `User`, `SensorData`, `RuleConfig`, `LatencySample` và `DeviceStatusEvent`. Trường và chỉ mục (`username` và `cmd_id` duy nhất, TTL 90 và 30 ngày) nằm ở Bảng G.9 (Phụ lục G.16).

### Chiến lược lưu trữ

Tần suất ghi là một bản tin mỗi 5 giây, tức 17 280 bản tin mỗi ngày, và chạy 90 ngày thì `SensorData` đạt khoảng 1,56 triệu document (tính từ chu kỳ gửi, chưa phải số đo thực tế). Số đo giữ 90 ngày để dữ liệu nhập từ tháng 10 còn đến buổi bảo vệ, mẫu độ trễ và sự kiện thiết bị giữ 30 ngày, tài khoản và cấu hình luật không có TTL. API lịch sử trả tối đa 500 điểm. Cửa sổ có hơn 500 bản ghi thì backend gom theo khoảng thời gian bằng `aggregate`. Nhiệt độ và độ ẩm lấy trung bình (làm tròn 0,1), rò nước lấy giá trị lớn nhất để sự kiện rò ngắn không bị san phẳng. `RuleConfig` là singleton nhờ chỉ mục duy nhất partial và upsert (Phụ lục G.6). Nhóm chọn MongoDB thường thay vì cơ sở dữ liệu chuỗi thời gian vì lưu được cả tài khoản và cấu hình.

## Thiết kế API

Backend cung cấp chín endpoint dưới tiền tố `/api` (Bảng 3.5). Xác thực dùng `Authorization: Bearer <JWT>`, token hết hạn sau 1 giờ. Cột quyền có ba mức: không cần đăng nhập, cần JWT hợp lệ, và cần JWT của admin.

Bảng 3.5: Danh sách REST API

| Phương thức | Đường dẫn | Quyền | Mục đích |
|---|---|---|---|
| POST | `/api/register` | không | Đăng ký, vai trò luôn là user |
| POST | `/api/login` | không, giới hạn sai | Đăng nhập, trả token và vai trò |
| GET | `/api/health` | không | Kiểm tra backend còn chạy |
| GET | `/api/history` | JWT | Lịch sử số đo, `range` 1h, 24h, 7d |
| GET | `/api/rules` | JWT | Đọc cấu hình luật |
| PUT | `/api/rules` | admin | Cập nhật một phần cấu hình luật |
| POST | `/api/control` | admin | Điều khiển tay quạt, còi (manual) |
| GET | `/api/metrics/latency` | JWT | Thống kê độ trễ, số lệnh mất |
| GET | `/api/device/status` | JWT | Trạng thái và 10 sự kiện gần nhất |

Đặc tả đầy đủ nằm ở `docs/api/openapi.json` (OpenAPI 3), được một test tự động đối chiếu với route của backend. Mã lỗi: 400 dữ liệu sai, 401 thiếu hoặc sai token, 403 không đủ quyền, 409 điều khiển tay lúc đang auto, 429 đăng nhập sai quá 5 lần trong 15 phút, 503 backend chưa nối được MQTT. Quy tắc kiểm tra đầu vào và cách tính p50, p95, `lost` nằm ở Phụ lục G.6.

<!-- owner: tuan -->
## Thiết kế giao diện

[Tuấn viết: các màn hình dashboard, đăng nhập, quản trị, luồng thao tác và hình wireframe hoặc ảnh chụp, kèm bảng map màn hình với API ở Bảng 3.5.]
