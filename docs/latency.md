# Đo độ trễ lệnh điều khiển đến relay (U7)

Độ trễ = thời điểm backend nhận `ack` trừ `sent_at` trong lệnh. Đây là thời gian khứ hồi: backend -> broker -> ESP32 -> relay đóng -> ack -> broker -> backend.

## Contract MQTT

Lệnh (topic `rack01/control`, QoS 1, retain) chỉ thêm hai trường, các trường cũ giữ nguyên:

```json
{"fan":"ON","alarm":"OFF","power":"ON","cmd_id":"3f2b8c1e-...","sent_at":1794739880014}
```

- `cmd_id`: chuỗi UUID duy nhất cho mỗi lần gửi.
- `sent_at`: thời điểm backend gửi, mili giây Unix (UTC).

Ack (topic `rack01/ack`, QoS 0 hoặc 1, không retain), ESP32 gửi ngay sau khi `digitalWrite` relay:

```json
{"cmd_id":"3f2b8c1e-..."}
```

Ack thiếu `cmd_id`, không phải JSON, `cmd_id` lạ hoặc ack lặp lần hai đều bị bỏ qua (chỉ ghi log), backend không lỗi.

Lưu ý: lệnh retain được broker gửi lại khi ESP32 kết nối lại, ESP32 ack lệnh đó thì độ trễ đo được gồm cả thời gian mất kết nối. Khi đo cho báo cáo, hãy đo lúc mạng ổn định.

## Code mẫu firmware (ArduinoJson v6)

Trong callback nhận `rack01/control`, sau khi đặt relay:

```cpp
const char* ACK_TOPIC = "rack01/ack";

void sendAck(const char* cmdId) {
  StaticJsonDocument<96> ack;
  ack["cmd_id"] = cmdId;
  char buf[96];
  serializeJson(ack, buf);
  client.publish(ACK_TOPIC, buf);
}

// trong callback, sau khi parse `doc` từ payload:
digitalWrite(RELAY_PIN, relayOn ? RELAY_ON : RELAY_OFF);
const char* cmdId = doc["cmd_id"];
if (cmdId) sendAck(cmdId);   // chỉ ack khi lệnh có cmd_id
```

Phải gửi ack ngay sau `digitalWrite`, không đặt sau `delay()` hay đọc cảm biến, nếu không số đo cao hơn thực tế. Buffer của PubSubClient cần đủ lớn cho lệnh có `cmd_id` (khoảng 130 byte); nếu cần gọi `client.setBufferSize(256)`.

## API

`GET /api/metrics/latency?range=1h|24h|7d` (mặc định `24h`, cần đăng nhập, `range` sai trả 400):

```json
{"range":"24h","count":120,"avg":182.4,"p50":170,"p95":310,"max":450,"lost":2}
```

- `count`, `avg`, `p50`, `p95`, `max`: tính trên các lệnh đã có ack (ms; `null` khi `count` = 0). Percentile theo nearest-rank.
- `lost`: số lệnh gửi trong khoảng đó mà không có ack sau hơn 10 giây (mất gói hoặc firmware chưa gửi ack).

## Cách đo cho báo cáo chương 6

1. Nạp firmware có ack, chạy backend, đăng nhập lấy token.
2. Tạo nhiều lệnh bằng cách đổi ngưỡng quạt qua `PUT /api/rules` hoặc làm nóng cảm biến, hoặc nút điều khiển tay (T3). Mỗi lần lệnh đổi mới có một mẫu; lệnh giống lệnh trước không được gửi nên không tạo mẫu.
3. Lặp ít nhất 30 lần, rồi gọi `GET /api/metrics/latency?range=1h`.
4. Ghi `count`, `avg`, `p50`, `p95`, `max`, `lost` vào bảng; chụp màn hình phản hồi. Nêu điều kiện đo (Wi-Fi, vị trí broker EMQX Cloud).
5. Kiểm không cần phần cứng: dùng MQTT Explorer publish `{"cmd_id":"<cmd_id vừa gửi>"}` lên `rack01/ack`, API trả `count` tăng.

## Lưu trữ và rollback

Mỗi lệnh gửi được ghi ngay vào collection `latencysamples` (`cmd_id`, `source`, `sent_at`, `acked_at`, `latency_ms`, `created_at`) với `acked_at`/`latency_ms` là `null` cho tới khi có ack; nhờ vậy số `lost` không mất khi restart backend. Tự xoá sau 30 ngày (TTL trên `created_at`).

Rollback: `db.latencysamples.drop()`. Collection mới, không ảnh hưởng dữ liệu cũ.
