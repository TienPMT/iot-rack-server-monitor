# Chịu lỗi mất Wi-Fi / mất nguồn (U9)

## Cách hoạt động

- ESP32 nối lại Wi-Fi (mỗi 10 s) và MQTT (mỗi 5 s) bằng `millis()`, không chặn; cảm biến vẫn đọc và in Serial mỗi 5 s khi mất mạng (dòng `OFFLINE, so do: {...}`).
- Mất MQTT quá `OFFLINE_FALLBACK_MS` (30 s) thì dùng luật tại chỗ: nhiệt độ > 45 °C (`FALLBACK_FAN_TEMP_C`) hoặc có rò nước thì relay ON, ngược lại OFF. Luật dự phòng chỉ chạy khi đọc DHT22 thành công.
- Khi khởi động relay được đặt OFF trước khi kết nối. Sau khi kết nối lại, broker gửi lệnh retained cuối cùng trên `rack01/control` và relay theo lệnh đó (lệnh có `cmd_id` thì ESP32 gửi ack).
- LWT `rack01/status`: `online` (retained) khi kết nối, `offline` do broker phát khi ESP32 mất kết nối (sau keepalive, vài chục giây). Backend lưu mỗi lần đổi trạng thái vào `devicestatusevents`; sự kiện `online` sau `offline` có `offline_duration_ms`.
- API: `GET /api/device/status` (Bearer token) trả `{status, since, events[10 mới nhất]}`; `status` là `unknown` khi chưa có sự kiện.

## Chuẩn bị

1. Nạp firmware mới (Arduino IDE, thư viện PubSubClient >= 2.8 để có `setBufferSize`), mở Serial Monitor 115200.
2. Backend chạy, đăng nhập lấy token, kiểm tra `GET /api/device/status` trả `online`.
3. Mongo: `db.devicestatusevents.find().sort({at:-1}).limit(5)`.

## Kịch bản 1: rút router 60 s

| Bước | Thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | Rút nguồn router, ghi giờ | Serial: `Wi-Fi chua ket noi, thu lai...` lặp mỗi 10 s; vẫn in `OFFLINE, so do: ...` mỗi 5 s |
| 2 | Chờ > 30 s, hơ nóng DHT22 trên 45 °C (hoặc làm ướt cảm biến nước) | Serial: `MAT MQTT lau: dung luat du phong tai cho`, `-> Relay du phong: ON`; relay đóng |
| 3 | Sau vài chục giây | DB: sự kiện `offline` (do LWT) |
| 4 | Cắm lại router sau 60 s | Serial: `Thanh cong!`, rồi `Nhan lenh tu Backend ...` (lệnh retained), relay theo lệnh |
| 5 | Kiểm tra DB / API | Sự kiện `online` với `offline_duration_ms` xấp xỉ thời gian mất kết nối |

## Kịch bản 2: rút nguồn 12 V rồi cắm lại

Cảnh báo an toàn: không nối USB laptop khi adapter 12 V đang cấp VIN.

| Bước | Thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | Rút adapter 12 V | Relay nhả, ESP32 tắt; sau keepalive DB có sự kiện `offline` |
| 2 | Cắm lại adapter | Relay OFF ngay lúc khởi động (trạng thái an toàn) |
| 3 | ESP32 kết nối lại | Serial nhận lệnh retained, relay về đúng trạng thái lệnh cuối (ON nếu lệnh cuối bật quạt/còi) |
| 4 | Kiểm tra DB | Sự kiện `online` với `offline_duration_ms` bằng thời gian mất nguồn |

## Bảng kết quả (N3 điền)

| Kịch bản | Thời gian mất | Serial vẫn in số đo? | Relay dự phòng đúng? | Sự kiện offline trong DB? | Sự kiện online + duration? | Relay sau khi nối lại | Ghi chú |
|---|---|---|---|---|---|---|---|
| Rút router | 60 s | | | | | | |
| Rút nguồn 12 V | | n/a | n/a | | | | |

## Rollback

- Backend: bỏ subscribe `rack01/status` và route `/api/device/status`; xóa dữ liệu bằng `db.devicestatusevents.drop()`. Collection mới, không ảnh hưởng dữ liệu cũ.
- Firmware: nạp lại phiên bản trước (`git show HEAD:esp32/esp32.ino`, rồi nhập lại thông tin Wi-Fi/MQTT).

## Kịch bản 3: DHT22 lỗi hoặc treo

Cách làm: rút dây DATA của DHT22 (GPIO23) khi ESP32 đang chạy. Cắm lại để kiểm tra phục hồi. Dây còn nối với relay nên chú ý an toàn điện như các kịch bản trên.

| Bước | Thao tác | Kết quả mong đợi | Kết quả thực tế |
|---|---|---|---|
| 1 | Rút dây DATA DHT22 | Serial: `Gui goi loi cam bien: {...}` mỗi 5 s, gói chỉ có `water_leak` và `sensor_error` | |
| 2 | Chờ khoảng 30 s | Serial: `LOI: DHT22 loi lien tiep, khoi tao lai cam bien` | |
| 3 | Làm ướt cảm biến nước | Backend vẫn lưu gói, còi ON (rò nước vẫn báo), lệnh quạt/nguồn giữ như lần gửi trước (thiếu nhiệt độ nên không đổi; quạt đang chạy không bị tắt) | |
| 4 | Mở dashboard | Hiện "Lỗi cảm biến", không hiện nhiệt độ cũ như số mới | |
| 5 | Chờ khoảng 5 phút | Serial: `LOI: DHT22 loi lien tuc qua lau, khoi dong lai ESP32 (lan <n>)...`, ESP32 khởi động lại (soft reset, không cắt nguồn DHT22). Tối đa 3 lần liên tiếp, sau đó `LOI: DHT22 van loi sau so lan khoi dong lai toi da, chi khoi tao lai cam bien` | |
| 6 | Tắt hẳn ESP32 hơn 2 phút | Log backend: `CANH BAO: khong nhan telemetry ...` một lần; `GET /api/device/status` có `telemetry_stale: true` | |
| 7 | Cắm lại DHT22 | Serial: `DHT22 doc lai binh thuong`; log backend `Cam bien dht22 hoat dong lai` và `Telemetry phuc hoi sau ...` | |
