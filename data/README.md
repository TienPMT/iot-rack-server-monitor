# Bộ dữ liệu cảm biến Rack Server Monitor

## Tệp

`rack_server_monitor.sensordatas.json`: xuất từ collection `sensordatas` của MongoDB (mảng JSON, kiểu mở rộng của MongoDB: `$oid`, `$date`).

## Trường dữ liệu

| Trường | Kiểu | Đơn vị | Ý nghĩa |
|---|---|---|---|
| `_id` | `{"$oid": ...}` | - | Khóa bản ghi do MongoDB sinh |
| `temperature` | số thực | °C | Nhiệt độ từ DHT22 |
| `humidity` | số thực | % RH | Độ ẩm tương đối từ DHT22 |
| `water_leak` | boolean | - | `true` khi chân DO của cảm biến mưa/nước đọc mức LOW (có nước) |
| `timestamp` | `{"$date": ...}` | UTC (ISO 8601) | Thời điểm backend nhận và lưu bản tin |
| `__v` | số nguyên | - | Trường phiên bản nội bộ của Mongoose |

## Thống kê

* Số bản ghi: 877.
* Khoảng thời gian: 2026-10-07 23:04:32 UTC đến 2026-10-25 07:16:52 UTC.
* Chu kỳ lấy mẫu: 5 giây (trung vị 5,006 s). Có 19 khoảng trống dài hơn 60 giây (thiết bị tắt hoặc mất kết nối), nên dữ liệu không liên tục.
* `temperature`: 15 đến 88,1 °C.
* `humidity`: 10,4 đến 100 % RH.
* `water_leak = true`: 40 bản ghi.

## Cách thu thập

ESP32 đọc DHT22 và chân DO của cảm biến mưa/nước, gửi JSON qua MQTT/TLS (topic `rack01/telemetry`) tới EMQX Cloud. Backend Node.js nhận bản tin, kiểm tra hợp lệ rồi lưu vào MongoDB.

## Lưu ý khi sử dụng

* Có hai đợt test gia nhiệt có chủ đích vào ngày 2026-10-14 và 2026-10-25, nhiệt độ lên tới khoảng 88 °C. Đây không phải điều kiện vận hành bình thường của tủ rack; nên lọc riêng khi phân tích.
* 244 bản ghi có nhiệt độ trên 80 °C, vượt dải đo danh định của DHT22 (-40 đến 80 °C), nên các giá trị này kém tin cậy.
* Cảm biến chưa hiệu chuẩn: các hằng số bù (offset) nhiệt độ và độ ẩm trong firmware lúc đó bằng 0.
* `water_leak` là tín hiệu số nhị phân, không đo mức nước; có thể có báo giả do độ ẩm cao (độ ẩm đạt 100 %).

## Giấy phép

MIT, giống phần còn lại của repo (xem [`LICENSE`](../LICENSE)).
