# Kiểm thử và đánh giá

## Kiểm thử tự động

### Cách kiểm thử ứng dụng

Backend có 123 test tự động viết bằng `node:test`, chạy bằng `npm test`. Logic được tách thành hàm thuần để test không cần phần cứng, và test gọi `listen(0)` rồi gửi request thật bằng `fetch`. MQTT, đồng hồ, bộ sinh `cmd_id` và cơ sở dữ liệu được thay bằng đối tượng giả hoặc MongoDB cục bộ riêng (Phụ lục G.12). Mỗi test kiểm một hành vi, phần lớn có cả đường lỗi (401, 403, 400, trùng lặp), và lỗi ở Bảng 4.3 và G.5 đều có test tái hiện trước khi sửa.

### Các nhóm test

Bảng 6.1 nhóm test theo chức năng, số test lấy từ số khai báo `test(...)` (`env.test.js` sinh thêm bốn test vì vòng lặp tạo một test cho mỗi biến bắt buộc). Nội dung từng file ở Bảng G.6.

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

Lần chạy cuối: 123 test đạt, 0 lỗi, khoảng 3,5 giây, không chạm hệ thống thật (cần Node.js từ 20.19 và MongoDB cục bộ ở cổng 27017).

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

Độ trễ là thời gian từ lúc backend gửi lệnh đến lúc nhận ack, một vòng khứ hồi qua broker, ESP32 và relay. Để có đủ mẫu, nhóm chuyển sang manual, gửi ít nhất 30 lệnh bật tắt xen kẽ rồi gọi `GET /api/metrics/latency`, trả `count`, `avg`, `p50`, `p95`, `max` và `lost` (số lệnh chưa có ack sau 10 giây). Phép đo làm khi mạng ổn định vì lệnh retained gửi lại sau khi nối lại tính cả thời gian mất kết nối (Phụ lục G.12).

Bảng 6.3: Độ trễ lệnh điều khiển và số lệnh mất

| Lần đo | Điều kiện | Số lệnh | p50 (ms) | p95 (ms) | Max (ms) | Mất (lost) |
|---|---|---|---|---|---|---|
| 1 | [điền sau: Wi-Fi, khoảng cách tới router, giờ đo] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| 2 | [điền sau: điều kiện khác, nếu có] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |

Nhận xét về kết quả: [điền sau: so với chỉ tiêu p95 ở Bảng 3.2, nguyên nhân nếu có lệnh mất].

### Sai số cảm biến

Bảng 6.4 so sánh DHT22 với thiết bị chuẩn (phương pháp ở mục 4.5) trước và sau khi bù offset, số thô lấy từ Bảng 4.2.

Bảng 6.4: Sai số của DHT22 so với thiết bị chuẩn

| Đại lượng | Sai số theo hãng | Lệch trung bình trước khi bù | Lệch lớn nhất | Lệch sau khi bù |
|---|---|---|---|---|
| Nhiệt độ (°C) | ±0,5 | [điền sau] | [điền sau] | [điền sau] |
| Độ ẩm (%RH) | ±2 (tối đa ±5) | [điền sau] | [điền sau] | [điền sau] |

Sai số theo hãng lấy từ datasheet AM2302/DHT22 (dải đo -40 đến 80 °C và 0 đến 100 %RH, độ phân giải 0,1). Thiết bị chuẩn và sai số của nó: [điền sau: tên thiết bị, sai số]. Với cảm biến nước, số lần module báo đúng trong 5 lần khô và 5 lần ướt: [điền sau].

<!-- owner: tien -->
### Mức tiêu thụ điện

Nhóm dùng đồng hồ vạn năng số đo áp ra một chiều của LM2596S và mắc nối tiếp thang đo dòng một chiều tại cực dương nguồn tổng 12 V ở hai chế độ chờ và cảnh báo. Công suất tính theo P = U x I tính bằng W và điện năng 30 ngày tính theo A = P x 24 x 30 / 1000 tính bằng kWh tại Bảng 6.5.

Bảng 6.5: Kết quả đo điện áp, dòng điện và công suất tiêu thụ của hệ thống

| Chế độ vận hành | Áp nguồn, V | Áp ra LM2596, V | Dòng tổng, A | Công suất P, W | Điện năng tháng, kWh |
|---|---|---|---|---|---|
| Giám sát chờ khi relay tắt | [điền sau: V] | [điền sau: V] | [điền sau: A] | [điền sau: W] | [điền sau: kWh] |
| Cảnh báo khi relay bật tải 12 V | [điền sau: V] | [điền sau: V] | [điền sau: A] | [điền sau: W] | Không chạy cả tháng |

Nhận xét thực nghiệm: [điền sau: độ ổn định áp 5,0 V khi đóng tải, nhiệt độ LM2596S và chi phí tiền điện mỗi tháng].

<!-- owner: tri -->
### Dữ liệu vận hành 7 ngày

Đề bài yêu cầu ít nhất 7 ngày dữ liệu liên tục và 48 giờ không can thiệp. Mạch chạy 24/7, không đổi ngưỡng luật, không chuyển sang manual. Can thiệp duy nhất là tách tài khoản broker trong giờ đầu (mục 7.2), khiến backend khởi động lại và dữ liệu ngừng khoảng 1 phút, nên 48 giờ tính từ sau lần đó. Đo độ trễ chỉ làm sau khi hết 7 ngày. Một ngày có tối đa 17 280 bản tin, 7 ngày tối đa 120 960 (Bảng 6.6), dữ liệu thu thập ở Bảng G.7.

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

Hình 6.1 và 6.2 (biểu đồ nhiệt độ, độ ẩm, các khoảng trống trong 7 ngày): [điền sau: biểu đồ xuất từ dashboard hoặc dữ liệu đã export].

Khoảng trống 13 giờ do đổi Wi-Fi (Bảng 4.3) nằm trước đợt này nên không tính vào Bảng 6.6, và bộ dữ liệu cũ 877 bản ghi trong `data/` cũng không dùng (Phụ lục G.12).

## So sánh với mục tiêu ban đầu

Bảng 6.7 đối chiếu yêu cầu ở Bảng 3.1 và 3.2 với cách kiểm chứng.

Bảng 6.7: Đối chiếu mục tiêu và kết quả

| Mục tiêu | Cách kiểm chứng | Kết quả |
|---|---|---|
| Gửi số đo mỗi 5 giây và lưu vào cơ sở dữ liệu | Dữ liệu 7 ngày (Bảng 6.6) | [điền sau: tỉ lệ nhận đủ] |
| Loại bản tin sai kiểu hoặc ngoài dải | `telemetryValidator.test.js` | Đạt trong test tự động (9 test) |
| Bốn luật tự động bật quạt, còi, cắt nguồn | `ruleEngine.test.js`, thử nóng cảm biến | Test đạt. Thử phần cứng: [điền sau]. `power` chưa có cơ cấu chấp hành (mục 7.2) |
| Đo độ trễ và số lệnh mất | Bảng 6.3 | [điền sau: p95 so với chỉ tiêu] |
| Thiết bị an toàn khi mất mạng | Rút router và rút nguồn thử tay: offline, luật dự phòng sau 30 giây, tự nối lại | Đạt trong lần thử tay, chưa lặp lại |
| Hiển thị trạng thái online và offline | `deviceStatus.test.js` | Đạt trong test tự động (12 test) |
| Phân quyền admin và user, giới hạn đăng nhập sai | `auth`, `loginRateLimit`, `control` | Đạt trong test tự động |
| Chạy 7 ngày, 48 giờ không can thiệp | Bảng 6.6 | [điền sau: có đạt không] |
| Sai số cảm biến sau hiệu chuẩn | Bảng 6.4 | [điền sau: độ lệch còn lại] |
