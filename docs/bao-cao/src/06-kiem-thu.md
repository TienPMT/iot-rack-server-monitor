# Kiểm thử và đánh giá

## Kiểm thử tự động

### Cách kiểm thử ứng dụng

Backend có 114 test tự động viết bằng `node:test`, bộ chạy test có sẵn của Node.js, không cần thêm thư viện. Lệnh `npm test` chạy mọi file trong thư mục `Backend/tests/`.

Nhóm tách logic ra các hàm thuần để test mà không cần phần cứng. Ví dụ `decideCommands` của rule engine chỉ nhận số đo và cấu hình, rồi trả lệnh. File `app.js` chỉ xuất ứng dụng Express, không tự mở cổng, không kết nối MongoDB hay MQTT. Test gọi `listen(0)` để hệ điều hành cấp một cổng trống, rồi gửi request thật bằng `fetch`.

Các phần phụ thuộc bên ngoài được thay bằng đối tượng giả:

- MQTT: test gắn một client giả vào `controlPublisher`, client này chỉ ghi lại bản tin đã publish và có thể giả lỗi publish.
- Thời gian và mã lệnh: đồng hồ và bộ sinh `cmd_id` được truyền vào từ ngoài, nên kết quả không đổi giữa các lần chạy.
- Cơ sở dữ liệu: các test của API dùng một MongoDB cục bộ, một cơ sở dữ liệu thử riêng, tách khỏi dữ liệu thật, và dữ liệu thử được xóa sau mỗi test. Các test hàm thuần không cần cơ sở dữ liệu.

Nhóm viết test tái hiện lỗi trước khi sửa. Các lỗi này nằm ở Bảng 4.4. Mỗi test kiểm một hành vi và đặt tên theo hành vi đó. Phần lớn có cả đường lỗi như thiếu token (401), không đủ quyền (403), dữ liệu sai (400) và trùng lặp.

### Các nhóm test

Bảng 6.1 nhóm test theo chức năng. Số test của mỗi file lấy từ số khai báo `test(...)` trong mã. File `env.test.js` sinh thêm bốn test vì một vòng lặp tạo một test cho từng biến môi trường bắt buộc.

Bảng 6.1: Số test tự động theo nhóm chức năng

| Nhóm chức năng | File | Kiểm tra gì | Số test |
|---|---|---|---|
| Rule engine | `ruleEngine.test.js` | Bốn luật, ngưỡng bằng thì chưa vượt, cờ bật tắt từng luật, chế độ manual, publish QoS 1 retain, không gửi lại lệnh trùng, thử lại khi lỗi, kiểm tra dữ liệu đổi cấu hình | 20 |
| Cấu hình luật | `rules.test.js` | `GET` và `PUT /api/rules`, quyền admin, đổi một phần, chỉ một document cấu hình dù gọi đồng thời | 7 |
| Điều khiển tay | `control.test.js` | `POST /api/control`: 401, 403, 400, 409 khi đang auto, gộp lệnh còn thiếu, 503 khi MQTT lỗi | 13 |
| Độ trễ lệnh | `latency.test.js` | Phân vị nearest-rank, `cmd_id` và `sent_at`, ghi ack, bỏ qua ack lạ hoặc lặp, đếm lệnh mất, lệnh lỗi đến muộn không xóa lệnh mới hơn | 13 |
| Trạng thái thiết bị | `deviceStatus.test.js` | Sự kiện online và offline, tính thời gian mất kết nối, bỏ qua bản tin trùng hoặc sai, ghi tuần tự, `GET /api/device/status` | 12 |
| Xác thực | `auth.test.js` | Đăng ký, đăng nhập, bỏ qua `role` từ client, 429 sau 5 lần sai, tạo và nâng quyền admin không trùng | 8 |
| Giới hạn đăng nhập | `loginRateLimit.test.js` | Cửa sổ 15 phút, đếm cả request đang chạy song song, giới hạn số khóa lưu trong bộ nhớ, kiểm tra tên và mật khẩu đăng ký | 11 |
| Kiểm tra telemetry | `telemetryValidator.test.js` | Dải nhiệt độ và độ ẩm, kiểu dữ liệu, `water_leak` phải là boolean, thông báo lỗi không lộ giá trị gốc, chỉ mục TTL 90 ngày | 9 |
| Lịch sử | `history.test.js` | Tham số `range`, cửa sổ thời gian theo đồng hồ giả, gom điểm khi quá 500 điểm | 9 |
| Cấu hình môi trường | `env.test.js` | Báo đúng tên biến bị thiếu hoặc rỗng, giá trị mặc định của `PORT` | 10 |
| Ứng dụng | `app.test.js` | Phục vụ `login.html` và `/api/health` khi không có cơ sở dữ liệu | 2 |
| **Tổng** | 11 file | | **114** |

### Cách chạy

Cần Node.js từ 20.19 trở lên và một MongoDB cục bộ ở cổng 27017 cho các test API. Lệnh chạy:

```
npm install
npm test
```

Kết quả lần chạy cuối: 114 test đạt, 0 test lỗi, thời gian chạy khoảng 3,5 giây. Các test không chạm hệ thống thật, vì client MQTT là đối tượng giả và cơ sở dữ liệu là bản cục bộ.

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

Độ trễ là thời gian từ lúc backend gửi lệnh đến lúc backend nhận được ack, tức là một vòng khứ hồi: backend, broker, ESP32, relay, rồi quay lại. Mỗi lệnh publish lên `rack01/control` mang thêm hai trường. Trường `cmd_id` là mã UUID duy nhất cho lệnh. Trường `sent_at` là thời điểm gửi tính bằng mili giây. Backend ghi ngay một mẫu `LatencySample` với `acked_at` rỗng. Sau khi đặt relay, ESP32 publish ack `{"cmd_id": ...}` lên `rack01/ack`. Backend khớp theo `cmd_id`, ghi `acked_at` và `latency_ms`. Ack lạ, thiếu `cmd_id` hoặc ack lặp bị bỏ qua và chỉ ghi log.

Lệnh giống lệnh gần nhất không được gửi lại, nên chỉ lệnh có thay đổi mới tạo mẫu. Để có đủ mẫu, nhóm chuyển `mode` sang manual rồi gửi ít nhất 30 lệnh bật tắt xen kẽ qua `POST /api/control`. Sau đó nhóm gọi `GET /api/metrics/latency?range=...` và chuyển `mode` về auto. Endpoint này trả `count`, `avg`, `p50`, `p95`, `max` và `lost`. Các phân vị p50 và p95 là giá trị mà 50 % và 95 % số lệnh có độ trễ nhỏ hơn hoặc bằng, tính theo cách nearest-rank. Số `lost` là số lệnh chưa có ack sau hơn 10 giây (`ACK_TIMEOUT_MS` trong `latencyService.js`).

Phép đo cần làm khi mạng ổn định. Lệnh được gửi retained, nên khi ESP32 nối lại, broker gửi lại lệnh cuối và độ trễ của lệnh đó gồm cả thời gian thiết bị mất kết nối. Đây là một giới hạn của phương pháp, không phải lỗi của đường truyền.

Bảng 6.3: Độ trễ lệnh điều khiển và số lệnh mất

| Lần đo | Điều kiện | Số lệnh | p50 (ms) | p95 (ms) | Max (ms) | Mất (lost) |
|---|---|---|---|---|---|---|
| 1 | [điền sau: Wi-Fi, khoảng cách tới router, giờ đo] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| 2 | [điền sau: điều kiện khác, nếu có] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |

Nhận xét về kết quả: [điền sau: so với chỉ tiêu p95 ở Bảng 3.2, nguyên nhân nếu có lệnh mất].

### Sai số cảm biến

Nhóm so sánh số đo của DHT22 với thiết bị chuẩn theo phương pháp ở mục 4.6. Bảng 6.4 so sánh số liệu trước và sau khi bù offset. Các số thô lấy từ Bảng 4.3.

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

Đề bài yêu cầu ít nhất 7 ngày dữ liệu liên tục và ít nhất 48 giờ chạy không can thiệp. Nhóm cho mạch chạy liên tục 24/7 trong 7 ngày. Trong thời gian này nhóm không rút mạch, không đổi ngưỡng luật và không chuyển sang chế độ manual. Can thiệp duy nhất là việc tách tài khoản broker trong giờ đầu của đợt chạy (mục 7.2). Backend phải khởi động lại nên dữ liệu ngừng khoảng 1 phút. Khoảng 48 giờ không can thiệp được tính từ sau lần khởi động lại này. Việc đo độ trễ ở mục trên chỉ làm sau khi hết 7 ngày.

Bảng 6.5 liệt kê dữ liệu hệ thống tự thu thập.

Bảng 6.5: Dữ liệu thu thập trong đợt chạy 7 ngày

| Dữ liệu | Collection | Tần suất | Thời gian giữ |
|---|---|---|---|
| Nhiệt độ, độ ẩm, rò nước (`SensorData`) | `sensordatas` | 5 giây một bản tin | 90 ngày |
| Sự kiện online, offline của thiết bị (`DeviceStatusEvent`) | `devicestatusevents` | Khi trạng thái đổi | 30 ngày |
| Mẫu độ trễ lệnh (`LatencySample`) | `latencysamples` | Khi lệnh đổi | 30 ngày |

Với chu kỳ 5 giây, một ngày có tối đa 17 280 bản tin và 7 ngày có tối đa 120 960. Số này là mức lý thuyết khi không mất bản tin nào. Bảng 6.6 so sánh với số bản ghi thực tế.

Bảng 6.6: Số bản ghi thực tế trong 7 ngày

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

Nhóm có một khoảng trống dữ liệu đã biết, nằm trước đợt chạy 7 ngày. Log cho thấy dữ liệu ngừng khoảng 13 giờ. Nguyên nhân là nhóm đổi mạng Wi-Fi nhưng ESP32 chưa được nạp lại thông tin Wi-Fi mới, nên nó không gửi được telemetry. Đây là lỗi vận hành của nhóm, không phải lỗi của backend hay broker. Nhóm sửa Wi-Fi trong firmware, nạp lại, rồi đặt mạch chạy liên tục bằng củ sạc 5 V. Khoảng trống này nằm ngoài cửa sổ 7 ngày nên không tính vào tỉ lệ nhận đủ ở Bảng 6.6. Nhóm vẫn ghi lại để người đọc biết khi xem dữ liệu của ngày đó.

Bộ dữ liệu cũ gồm 877 bản ghi từ giai đoạn thử nghiệm trước đó đã được export trong thư mục `data/`. Bộ này có 19 khoảng trống dài hơn 60 giây và 244 bản ghi trên 80 °C do nhóm cố ý gia nhiệt khi thử. Nhóm không dùng bộ này để tính tỉ lệ nhận đủ.

## So sánh với mục tiêu ban đầu

Bảng 6.7 đối chiếu các yêu cầu ở Bảng 3.1 và 3.2 với cách kiểm chứng. Cột kết quả chỉ ghi điều nhóm đã kiểm chứng. Chỗ nào chưa có số đo thì để trống.

Bảng 6.7: Đối chiếu mục tiêu và kết quả

| Mục tiêu | Cách kiểm chứng | Kết quả |
|---|---|---|
| Gửi số đo mỗi 5 giây và lưu vào cơ sở dữ liệu | Dữ liệu 7 ngày (Bảng 6.6) | [điền sau: tỉ lệ nhận đủ] |
| Loại bản tin sai kiểu hoặc ngoài dải | `telemetryValidator.test.js` | Đạt trong test tự động (9 test) |
| Bốn luật tự động bật quạt, còi, cắt nguồn | `ruleEngine.test.js` và thử nóng cảm biến | Test tự động đạt. Thử với phần cứng: [điền sau]. Lệnh `power` chưa có cơ cấu chấp hành (mục 7.2) |
| Đo độ trễ và số lệnh mất | Bảng 6.3 | [điền sau: p95 so với chỉ tiêu] |
| Thiết bị an toàn khi mất mạng | Rút router và rút nguồn thử tay: thấy trạng thái offline, luật dự phòng sau 30 giây, tự nối lại | Đạt trong lần thử tay. Chưa có số liệu lặp lại |
| Hiển thị trạng thái online và offline | `deviceStatus.test.js` | Đạt trong test tự động (12 test) |
| Phân quyền admin và user, giới hạn đăng nhập sai | `auth.test.js`, `loginRateLimit.test.js`, `control.test.js` | Đạt trong test tự động |
| Chạy liên tục ít nhất 7 ngày, ít nhất 48 giờ không can thiệp | Bảng 6.6 | [điền sau: có đạt không] |
| Sai số cảm biến sau hiệu chuẩn | Bảng 6.4 | [điền sau: độ lệch còn lại] |
