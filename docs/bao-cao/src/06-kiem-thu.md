# Kiểm thử và đánh giá

## Kiểm thử tự động

### Cách kiểm thử ứng dụng

Backend có 123 test tự động viết bằng `node:test` của Node.js, chạy bằng `npm test` trên mọi file trong `Backend/tests/`. Nhóm tách logic ra các hàm thuần để test mà không cần phần cứng, ví dụ `decideCommands` chỉ nhận số đo và cấu hình rồi trả lệnh. `app.js` chỉ xuất ứng dụng Express, test gọi `listen(0)` để lấy một cổng trống rồi gửi request thật bằng `fetch`. Các phần phụ thuộc bên ngoài được thay bằng đối tượng giả:

- MQTT: client giả gắn vào `controlPublisher`, chỉ ghi lại bản tin đã publish và có thể giả lỗi publish.
- Thời gian và mã lệnh: đồng hồ và bộ sinh `cmd_id` truyền từ ngoài, nên kết quả không đổi giữa các lần chạy.
- Cơ sở dữ liệu: test API dùng một MongoDB cục bộ riêng, tách khỏi dữ liệu thật và xóa sạch sau mỗi test.

Mỗi test kiểm một hành vi và đặt tên theo hành vi đó, phần lớn có cả đường lỗi như thiếu token (401), không đủ quyền (403), dữ liệu sai (400) và trùng lặp. Nhóm viết test tái hiện lỗi trước khi sửa, các lỗi này nằm ở Bảng 4.3 và Bảng G.5.

### Các nhóm test

Bảng 6.1 nhóm test theo chức năng, số test lấy từ số khai báo `test(...)` trong mã. File `env.test.js` sinh thêm bốn test vì một vòng lặp tạo một test cho mỗi biến môi trường bắt buộc. Nội dung kiểm tra của từng file nằm ở Bảng G.6.

Bảng 6.1: Số test tự động theo nhóm chức năng

| Nhóm chức năng | File | Số test |
|---|---|---|
| Rule engine | `ruleEngine.test.js` | 20 |
| Cấu hình luật | `rules.test.js` | 7 |
| Điều khiển tay | `control.test.js` | 13 |
| Độ trễ lệnh | `latency.test.js` | 13 |
| Trạng thái thiết bị | `deviceStatus.test.js` | 12 |
| Xác thực | `auth.test.js` | 10 |
| Giới hạn đăng nhập | `loginRateLimit.test.js` | 11 |
| Kiểm tra telemetry | `telemetryValidator.test.js` | 9 |
| Lịch sử | `history.test.js` | 10 |
| Cấu hình môi trường | `env.test.js` | 10 |
| Ứng dụng | `app.test.js` | 2 |
| Tài liệu API khớp router | `openapi.test.js` | 6 |
| **Tổng** | 12 file | **123** |

Cần Node.js từ 20.19 và một MongoDB cục bộ ở cổng 27017 cho các test API, rồi chạy `npm install` và `npm test`. Kết quả lần chạy cuối: 123 test đạt, 0 test lỗi, khoảng 3,5 giây. Các test không chạm hệ thống thật.

<!-- owner: nam -->
## Bảng kịch bản kiểm thử

Bảng 6.2: Kịch bản kiểm thử và kết quả

| ID | Kịch bản | Bước | Kết quả mong đợi | Kết quả thực tế | Đạt |
|---|---|---|---|---|---|
| TC01 | [Nam viết: kịch bản] | [Nam viết: bước] | [Nam viết: mong đợi] | [điền sau] | [điền sau] |
| TC02 | [Nam viết: kịch bản] | [Nam viết: bước] | [Nam viết: mong đợi] | [điền sau] | [điền sau] |

<!-- owner: tri -->
## Số liệu đo

### Độ trễ và tỉ lệ mất gói

Độ trễ là thời gian từ lúc backend gửi lệnh đến lúc nhận được ack, tức một vòng khứ hồi qua broker, ESP32 và relay. Mỗi lệnh publish mang `cmd_id` (UUID) và `sent_at` (mili giây). Backend ghi một mẫu `LatencySample` với `acked_at` rỗng, rồi khi ESP32 gửi ack thì khớp theo `cmd_id` và ghi `acked_at`, `latency_ms`. Ack lạ, thiếu `cmd_id` hoặc ack lặp bị bỏ qua và chỉ ghi log.

Lệnh giống lệnh gần nhất không được gửi lại, nên để có đủ mẫu, nhóm chuyển `mode` sang manual, gửi ít nhất 30 lệnh bật tắt xen kẽ qua `POST /api/control`, gọi `GET /api/metrics/latency?range=...` rồi chuyển về auto. Endpoint trả `count`, `avg`, `p50`, `p95`, `max` và `lost`. P50 và p95 là giá trị mà 50 % và 95 % số lệnh có độ trễ nhỏ hơn hoặc bằng (nearest-rank). Số `lost` là số lệnh chưa có ack sau hơn 10 giây (`ACK_TIMEOUT_MS`). Phép đo cần làm khi mạng ổn định, vì lệnh retained gửi lại sau khi ESP32 nối lại sẽ tính cả thời gian mất kết nối vào độ trễ. Đây là giới hạn của phương pháp, không phải lỗi đường truyền.

Bảng 6.3: Độ trễ lệnh điều khiển và số lệnh mất

| Lần đo | Điều kiện | Số lệnh | p50 (ms) | p95 (ms) | Max (ms) | Mất (lost) |
|---|---|---|---|---|---|---|
| 1 | [điền sau: Wi-Fi, khoảng cách tới router, giờ đo] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| 2 | [điền sau: điều kiện khác, nếu có] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |

Nhận xét về kết quả: [điền sau: so với chỉ tiêu p95 ở Bảng 3.2, nguyên nhân nếu có lệnh mất].

### Sai số cảm biến

Nhóm so sánh số đo của DHT22 với thiết bị chuẩn theo phương pháp ở mục 4.5. Bảng 6.4 so sánh trước và sau khi bù offset, số thô lấy từ Bảng 4.2.

Bảng 6.4: Sai số của DHT22 so với thiết bị chuẩn

| Đại lượng | Sai số theo hãng | Lệch trung bình trước khi bù | Lệch lớn nhất | Lệch sau khi bù |
|---|---|---|---|---|
| Nhiệt độ (°C) | ±0,5 | [điền sau] | [điền sau] | [điền sau] |
| Độ ẩm (%RH) | ±2 (tối đa ±5) | [điền sau] | [điền sau] | [điền sau] |

Cột sai số theo hãng lấy từ datasheet AM2302/DHT22 (dải đo -40 đến 80 °C và 0 đến 100 %RH, độ phân giải 0,1). Thiết bị chuẩn và sai số của nó: [điền sau: tên thiết bị, sai số]. Với cảm biến nước, kết quả là số lần module báo đúng trong 5 lần khô và 5 lần ướt: [điền sau].

<!-- owner: tien -->
### Mức tiêu thụ điện

[Tiến viết: công suất đo được ở trạng thái chờ và khi relay đóng.]

<!-- owner: tri -->
### Dữ liệu vận hành 7 ngày

Đề bài yêu cầu ít nhất 7 ngày dữ liệu liên tục và ít nhất 48 giờ chạy không can thiệp. Nhóm cho mạch chạy 24/7 trong 7 ngày, không rút mạch, không đổi ngưỡng luật và không chuyển sang manual. Can thiệp duy nhất là việc tách tài khoản broker trong giờ đầu của đợt chạy (mục 7.2), khiến backend phải khởi động lại và dữ liệu ngừng khoảng 1 phút. Khoảng 48 giờ không can thiệp được tính từ sau lần khởi động lại này. Việc đo độ trễ chỉ làm sau khi hết 7 ngày. Các loại dữ liệu hệ thống tự thu thập nằm ở Bảng G.7. Với chu kỳ 5 giây, một ngày có tối đa 17 280 bản tin và 7 ngày tối đa 120 960, là mức lý thuyết khi không mất bản tin nào. Bảng 6.5 so sánh với số thực tế.

Bảng 6.5: Số bản ghi thực tế trong 7 ngày

| Chỉ tiêu | Giá trị |
|---|---|
| Thời gian chạy | 7 ngày liên tục, tính từ bản ghi đầu tiên |
| Số bản ghi `SensorData` | [điền sau: số bản ghi] |
| Số bản ghi tối đa theo lý thuyết | 120 960 |
| Tỉ lệ nhận đủ | [điền sau: phần trăm] |
| Khoảng trống dài hơn 60 giây | [điền sau: số khoảng và tổng thời gian] |
| Số lần thiết bị offline | [điền sau: từ `GET /api/device/status`] |
| Nhiệt độ thấp nhất, cao nhất, trung bình | [điền sau: °C] |
| Độ ẩm thấp nhất, cao nhất, trung bình | [điền sau: %RH] |
| Số bản tin báo rò nước | [điền sau] |

Hình 6.1 và 6.2 sẽ là biểu đồ nhiệt độ, độ ẩm và các khoảng trống trong 7 ngày: [điền sau: biểu đồ xuất từ dashboard hoặc từ dữ liệu đã export].

Nhóm có một khoảng trống dữ liệu đã biết nằm trước đợt chạy 7 ngày: dữ liệu ngừng khoảng 13 giờ do đổi mạng Wi-Fi mà ESP32 chưa được nạp lại thông tin mới (Bảng 4.3). Khoảng trống này nằm ngoài cửa sổ 7 ngày nên không tính vào tỉ lệ nhận đủ ở Bảng 6.5. Bộ dữ liệu cũ gồm 877 bản ghi từ giai đoạn thử nghiệm trước đó, export trong thư mục `data/`. Bộ này có 19 khoảng trống dài hơn 60 giây và 244 bản ghi trên 80 °C do nhóm cố ý gia nhiệt khi thử. Nhóm không dùng bộ này để tính tỉ lệ nhận đủ.

## So sánh với mục tiêu ban đầu

Bảng 6.6 đối chiếu các yêu cầu ở Bảng 3.1 và 3.2 với cách kiểm chứng. Cột kết quả chỉ ghi điều nhóm đã kiểm chứng, chỗ chưa có số đo thì để trống.

Bảng 6.6: Đối chiếu mục tiêu và kết quả

| Mục tiêu | Cách kiểm chứng | Kết quả |
|---|---|---|
| Gửi số đo mỗi 5 giây và lưu vào cơ sở dữ liệu | Dữ liệu 7 ngày (Bảng 6.5) | [điền sau: tỉ lệ nhận đủ] |
| Loại bản tin sai kiểu hoặc ngoài dải | `telemetryValidator.test.js` | Đạt trong test tự động (9 test) |
| Bốn luật tự động bật quạt, còi, cắt nguồn | `ruleEngine.test.js` và thử nóng cảm biến | Test tự động đạt. Thử với phần cứng: [điền sau]. Lệnh `power` chưa có cơ cấu chấp hành (mục 7.2) |
| Đo độ trễ và số lệnh mất | Bảng 6.3 | [điền sau: p95 so với chỉ tiêu] |
| Thiết bị an toàn khi mất mạng | Rút router và rút nguồn thử tay: thấy trạng thái offline, luật dự phòng sau 30 giây, tự nối lại | Đạt trong lần thử tay. Chưa có số liệu lặp lại |
| Hiển thị trạng thái online và offline | `deviceStatus.test.js` | Đạt trong test tự động (12 test) |
| Phân quyền admin và user, giới hạn đăng nhập sai | `auth.test.js`, `loginRateLimit.test.js`, `control.test.js` | Đạt trong test tự động |
| Chạy liên tục ít nhất 7 ngày, ít nhất 48 giờ không can thiệp | Bảng 6.5 | [điền sau: có đạt không] |
| Sai số cảm biến sau hiệu chuẩn | Bảng 6.4 | [điền sau: độ lệch còn lại] |
