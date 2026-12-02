# Bộ dữ liệu cảm biến Rack Server Monitor

## Tệp

`rack_server_monitor.sensordatas.json`: xuất từ collection `sensordatas` của MongoDB (mảng JSON, kiểu mở rộng của MongoDB: `$oid`, `$date`).

`rack_server_monitor_2026-11-16_2026-12-02.csv`: đợt chạy dài tháng 11 (16/11 đến 02/12/2026), xuất từ cùng collection bằng script chỉ đọc. Mô tả ở mục "Bộ dữ liệu tháng 11 (CSV)" bên dưới. Các mục "Trường dữ liệu", "Thống kê" và "Lưu ý khi sử dụng" ngay sau đây là của bộ JSON tháng 10.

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

## Bộ dữ liệu tháng 11 (CSV)

Giờ trong mục này là giờ Việt Nam (UTC+7). Cột thời gian trong file là UTC.

### Trường dữ liệu

| Cột | Kiểu | Đơn vị | Ý nghĩa |
|---|---|---|---|
| `timestamp_utc` | chuỗi ISO 8601 | UTC | Thời điểm backend nhận và lưu bản tin |
| `temperature_c` | số thực, làm tròn 0,1 | °C | Nhiệt độ từ DHT22. Để trống khi đọc lỗi |
| `humidity_pct` | số thực, làm tròn 0,1 | % RH | Độ ẩm từ DHT22. Để trống khi đọc lỗi |
| `water_leak` | `true` hoặc `false` | - | `true` khi cảm biến nước báo có nước |
| `sensor_error` | chuỗi | - | `dht22` khi firmware đọc DHT22 thất bại. Khi đó chỉ còn `water_leak` |

### Thống kê

* Số bản ghi: 253.086, từ 22:00:00 ngày 16/11 đến 15:29:24 ngày 02/12/2026.
* Có nhiệt độ và độ ẩm hợp lệ: 183.972 bản ghi (72,7 %). Bản ghi `sensor_error = dht22`: 69.114.
* Nhiệt độ: 14,7 đến 43,0 °C, trung bình 30,1 °C. Độ ẩm: 36,0 đến 81,9 % RH, trung bình 66,0 % RH.
* `water_leak = true`: 0 bản ghi (đợt này không thử rò nước).
* Có 7 khoảng trống dài hơn 60 giây, tổng 24,4 giờ. Hai khoảng dài: 07:30 ngày 20/11 đến 01:58 ngày 21/11 (18,5 giờ) và 18:34 ngày 01/12 đến 00:19 ngày 02/12 (5,75 giờ).
* Chuỗi truyền liền dài nhất: 01:58 ngày 21/11 đến 18:34 ngày 01/12, tức 10 ngày 16 giờ 36 phút. Các ngày 22/11 đến 30/11 nhận 99,96 % đến 100 % số bản tin dự kiến (17.280 bản tin mỗi ngày).
* DHT22 treo (lỗi liên tục từ 10 phút trở lên) 5 lần:
  * 00:15 đến 11:36 ngày 24/11 (11,4 giờ)
  * 03:01 ngày 25/11 đến 13:07 ngày 27/11 (58,1 giờ)
  * 00:11 đến 18:19 ngày 28/11 (18,1 giờ)
  * 08:02 đến 13:02 ngày 30/11 (5,0 giờ)
  * 00:51 đến 01:39 ngày 02/12 (0,8 giờ)
* Chuỗi nhiệt ẩm liền dài nhất, không có lần treo nào từ 10 phút trở lên: 01:58 ngày 21/11 đến 00:15 ngày 24/11 (2 ngày 22 giờ).

### Lưu ý khi sử dụng

* Mạch chạy bằng sạc 5 V qua USB, không nối tải 12 V.
* Từ 00:25 ngày 02/12, DHT22 nằm trong hũ muối NaCl để hiệu chuẩn độ ẩm. Độ ẩm khoảng 78 % RH trong đoạn này là độ ẩm trong hũ, không phải độ ẩm phòng. Nên bỏ đoạn này khi phân tích môi trường tủ.
* Trước khoảng 15:27 ngày 02/12, firmware chưa bù độ ẩm (offset 0). Sau mốc đó firmware bù -2,9 % RH theo kết quả hiệu chuẩn.
* 285 bản ghi có nhiệt độ dưới 20 °C, nghi là đọc sai khi DHT22 sắp treo. Nên lọc riêng.
* Nhiệt độ chưa hiệu chuẩn, sai số theo hãng ±0,5 °C.

## Giấy phép

MIT, giống phần còn lại của repo (xem [`LICENSE`](../LICENSE)).
