# Tư liệu cho báo cáo chương 2–4 (Trí tự viết lại bằng lời của mình)

Chỉ là bảng, sơ đồ, gạch đầu dòng; mọi dữ kiện lấy từ code trong repo. Chỗ nào suy ra thêm có ghi "(suy luận)". Không có host, tài khoản, mật khẩu.

## 1. Sơ đồ khối hệ thống

```mermaid
flowchart LR
  subgraph Rack["Tủ rack (phần cứng)"]
    DHT["DHT22 (GPIO23)<br/>nhiệt độ, độ ẩm"]
    RAIN["Cảm biến mưa/nước DO (GPIO34)"]
    ESP["ESP32"]
    RLY["Relay (GPIO26)"]
    LOAD["Quạt / đèn-còi 12 V"]
    DHT --> ESP
    RAIN --> ESP
    ESP --> RLY --> LOAD
  end
  EMQX["EMQX Cloud<br/>MQTT/TLS :8883, WSS :8084"]
  subgraph EC2["AWS EC2 Singapore"]
    CADDY["Caddy HTTPS :443"]
    BE["Backend Node.js/Express :3000<br/>rule engine + REST API + file tĩnh"]
    CADDY --> BE
  end
  ATLAS[("MongoDB Atlas M0")]
  WEB["Web dashboard (trình duyệt)"]
  ESP <-->|"MQTT/TLS 8883"| EMQX
  BE <-->|"MQTT/TLS 8883"| EMQX
  BE <--> ATLAS
  WEB -->|"HTTPS: login, history, rules, control"| CADDY
  WEB <-->|"WSS 8084: telemetry realtime"| EMQX
```

- Nguồn: 12 V -> LM2596 -> 5 V (ESP32 VIN, relay VCC); 3V3 của ESP32 cấp DHT22 và cảm biến nước; chung GND (CLAUDE.md, huong-dan-phan-cung).
- Cổng 3000 không mở ra ngoài, chỉ đi qua Caddy (docs/deploy.md).

## 2. Sơ đồ luồng dữ liệu

```mermaid
sequenceDiagram
  participant E as ESP32
  participant B as EMQX
  participant S as Backend
  participant D as MongoDB
  participant W as Dashboard
  Note over E,B: Kết nối: LWT rack01/status="offline" (QoS1, retain)
  E->>B: publish status "online" (retain)
  B->>S: status
  S->>D: DeviceStatusEvent (bỏ qua nếu trùng trạng thái trước)
  loop mỗi 5 s
    E->>B: telemetry {temperature, humidity, water_leak}
    B->>S: telemetry
    S->>S: validateTelemetry (sai kiểu/dải thì bỏ, không lưu)
    S->>D: lưu SensorData
    S->>S: ruleEngine.decideCommands
    alt lệnh khác lệnh gửi gần nhất
      S->>D: LatencySample {cmd_id, sent_at}
      S->>B: control {fan,alarm,power,cmd_id,sent_at} QoS1 retain
      B->>E: control
      E->>E: đặt relay
      E->>B: ack {cmd_id}
      B->>S: ack
      S->>D: cập nhật acked_at, latency_ms
    end
    B-->>W: telemetry qua WSS (realtime)
  end
  Note over B,S: ESP32 mất kết nối: broker phát LWT "offline"
  B->>S: status "offline"
  S->>D: DeviceStatusEvent offline
  W->>S: GET /api/history?range=... (Bearer)
  S->>D: find hoặc aggregate (gom điểm)
  S-->>W: mảng điểm đo
```

- Lệnh giống lệnh gửi gần nhất thì KHÔNG publish (controlPublisher.sameCommands), nên ack/latency chỉ có khi lệnh đổi.
- Sau khi ESP32 nối lại, broker phát lại lệnh retained cuối cùng; relay theo lệnh đó.

## 3. ERD (5 collection Mongoose; plan ghi 6, repo hiện có 5 model)

```mermaid
erDiagram
  USER {
    string username UK "unique, required"
    string password "bcrypt hash"
    string role "admin|user, default user"
  }
  SENSORDATA {
    number temperature
    number humidity
    boolean water_leak
    date timestamp "TTL 90 ngày"
  }
  RULECONFIG {
    number fan_temp_threshold "default 45"
    number critical_temp_threshold "default 50"
    number humidity_alert_threshold "default 85"
    boolean fan_rule_enabled "default true"
    boolean leak_alarm_enabled "default true"
    boolean humidity_alarm_enabled "default true"
    boolean critical_power_enabled "default true"
    string mode "auto|manual, default auto"
    string singleton UK "luôn 'main'"
  }
  LATENCYSAMPLE {
    string cmd_id UK "unique, required"
    string source "auto|manual"
    number sent_at "ms"
    number acked_at "ms, null tới khi ack"
    number latency_ms "null tới khi ack"
    date created_at "TTL 30 ngày"
  }
  DEVICESTATUSEVENT {
    string status "online|offline"
    date at
    number offline_duration_ms "chỉ ở online sau offline"
    date created_at "TTL 30 ngày"
  }
```

- Quan hệ: không có khóa ngoại/ref giữa các collection (không dùng populate). Liên kết duy nhất là logic: `LatencySample.cmd_id` khớp `cmd_id` trong payload control/ack (không phải ref DB).
- Các collection độc lập vì mỗi cái là một luồng ghi riêng (số đo, cấu hình, mẫu độ trễ, sự kiện thiết bị, tài khoản).
- Chỉ mục: `User.username` unique; `RuleConfig.singleton` unique (partial, chỉ khi trường tồn tại); `LatencySample.cmd_id` unique; TTL trên `SensorData.timestamp`, `LatencySample.created_at`, `DeviceStatusEvent.created_at`.
- `SensorData` không có chỉ mục nào khác ngoài TTL trên `timestamp` (cũng phục vụ truy vấn theo thời gian).
- Tên collection thật trong Mongo (Mongoose số nhiều hóa): `users`, `sensordatas`, `ruleconfigs`, `latencysamples`, `devicestatusevents` (suy luận từ quy ước Mongoose; docs ghi `latencysamples`, `devicestatusevents`).

## 4. Chiến lược lưu trữ

| Hạng mục | Giá trị | Nguồn |
|---|---|---|
| Tần suất ghi số đo | 1 bản tin / 5 s (`interval = 5000`) = 12/phút, 17 280/ngày | esp32.ino |
| TTL `SensorData` | 90 ngày (lý do trong code: dữ liệu import tháng 10 phải còn tới buổi bảo vệ) | SensorData.js |
| TTL `LatencySample` | 30 ngày | LatencySample.js |
| TTL `DeviceStatusEvent` | 30 ngày | DeviceStatusEvent.js |
| `User`, `RuleConfig` | không TTL | models |
| Ước lượng cỡ (suy luận) | 90 ngày x 17 280 = ~1,56 triệu document khi chạy liên tục | tính từ trên |

- Mẫu nhiệt độ lưu thẳng, không tiền xử lý; telemetry sai kiểu/dải bị loại trước khi lưu (nhiệt -40..80 °C, ẩm 0..100 %, `water_leak` phải boolean).
- Gom điểm cho lịch sử (`GET /api/history?range=1h|24h|7d`): đếm số bản ghi trong cửa sổ; nếu > 500 thì `aggregate` gom theo bucket thời gian (kích thước = ceil(range / 499) ms), lấy trung bình nhiệt/ẩm (làm tròn 0,1), `water_leak` = có ít nhất một lần true trong bucket (max). Kết quả <= 500 điểm.
- Không có `range`: trả 50 bản ghi mới nhất (sort timestamp giảm dần).
- `RuleConfig` là singleton: trường `singleton:'main'` + unique index, upsert; đồng thời hai request tạo thì bên thua (lỗi E11000) đọc lại bản đã tạo.
- Vì sao MongoDB: dữ liệu dạng document JSON khớp payload MQTT; schema linh hoạt (thêm trường như `cmd_id` không cần migration); TTL index tích hợp sẵn để tự xóa dữ liệu cũ; Atlas M0 miễn phí; driver Mongoose quen thuộc với Node.
- Cải tiến có thể nêu (đề bài có nhắc cơ sở dữ liệu chuỗi thời gian): InfluxDB / TimescaleDB, hoặc time-series collection của MongoDB, sẽ nén và truy vấn gom theo thời gian hiệu quả hơn; hiện gom điểm làm bằng `aggregate` thường (suy luận về lợi ích).

## 5. Bảng topic MQTT

| Topic | Chiều | Publisher | Subscriber | QoS | Retain | Payload ví dụ |
|---|---|---|---|---|---|---|
| `rack01/telemetry` | thiết bị -> cloud | ESP32 | Backend, Dashboard (WSS) | 0 (mặc định PubSubClient, suy luận: code không đặt QoS) | không | `{"temperature":36.5,"humidity":60,"water_leak":false}` |
| `rack01/control` | cloud -> thiết bị | Backend | ESP32 | 1 | có | `{"fan":"ON","alarm":"OFF","power":"ON","cmd_id":"<uuid>","sent_at":1794739880014}` |
| `rack01/ack` | thiết bị -> cloud | ESP32 | Backend | 0 (PubSubClient publish mặc định) | không | `{"cmd_id":"<uuid>"}` |
| `rack01/status` | thiết bị -> cloud | ESP32; LWT do broker phát | Backend | LWT QoS 1 | có (cả `online` lẫn LWT `offline`) | `online` / `offline` (chuỗi thô, không JSON) |

- Chu kỳ telemetry 5 s. Backend subscribe 3 topic: telemetry, ack, status (subscribe mặc định QoS 0).
- Client ID thiết bị `ESP32_Rack01`; backend dùng `nodejs_backend_<ngẫu nhiên>`.
- Dashboard chỉ subscribe `rack01/telemetry` (app.js).

## 6. Bảng REST API (tiền tố `/api`)

| Method | Path | Quyền | Body / query | Thành công | Lỗi |
|---|---|---|---|---|---|
| POST | `/register` | không | `{username, password}` (role bị bỏ qua, luôn `user`) | 201 | 400 (thiếu/không hợp lệ, trùng tài khoản), 500 |
| POST | `/login` | không (giới hạn đăng nhập sai) | `{username, password}` | 200 `{token, role}`, token JWT 1 giờ | 400 (sai/thiếu), 429 (sai quá 5 lần/15 phút theo IP+username, có `Retry-After`), 500 |
| GET | `/health` | không | - | 200 | - |
| GET | `/history` | token | `range=1h\|24h\|7d` (tùy chọn) | 200 mảng điểm | 400 (range sai), 401, 500 |
| GET | `/rules` | token | - | 200 cấu hình luật | 401, 500 |
| PUT | `/rules` | admin | JSON một phần: 3 ngưỡng (số 0..100), 4 cờ bật/tắt (boolean), `mode` (auto/manual); `fan_temp_threshold` < `critical_temp_threshold`; trường lạ bị từ chối | 200 cấu hình mới | 400, 401, 403, 500 |
| POST | `/control` | admin | `{fan?, alarm?}` mỗi trường `"ON"`/`"OFF"`; `power` không được phép | 200 `{commands, cmd_id}` | 400, 401, 403, 409 (đang auto), 503 (chưa có MQTT), 500 |
| GET | `/metrics/latency` | token | `range=1h\|24h\|7d` (mặc định 24h) | 200 `{range,count,avg,p50,p95,max,lost}` | 400, 401, 500 |
| GET | `/device/status` | token | - | 200 `{status,since,events[<=10]}`, `status` = `unknown` khi chưa có sự kiện | 401, 500 |

- Xác thực: header `Authorization: Bearer <JWT>`; JWT chứa `userId`, `role`; mật khẩu băm bcrypt (salt 10).
- `lost` = lệnh chưa có ack sau hơn 10 s. Phần trăm tính nearest-rank (docs/latency.md).
- Frontend và API cùng origin (backend phục vụ file tĩnh), vẫn bật `cors()`.

## 7. Rule engine và dự phòng ngoại tuyến

Chạy mỗi khi có telemetry hợp lệ; dùng so sánh `>` nên bằng ngưỡng chưa tính là vượt.

| # | Điều kiện | Kết quả | Cờ bật/tắt | Ngưỡng mặc định |
|---|---|---|---|---|
| 1 | nhiệt độ > `fan_temp_threshold` | `fan` = ON | `fan_rule_enabled` | 45 °C |
| 2 | `water_leak` = true | `alarm` = ON | `leak_alarm_enabled` | - |
| 3 | độ ẩm > `humidity_alert_threshold` | `alarm` = ON | `humidity_alarm_enabled` | 85 % |
| 4 | `water_leak` = true VÀ nhiệt độ > `critical_temp_threshold` | `power` = OFF | `critical_power_enabled` | 50 °C |

- Không rule nào thỏa: fan OFF, alarm OFF, power ON. Rule 2 và 3 cùng điều khiển `alarm` (OR).
- Chế độ `auto`: rule engine tự publish. Chế độ `manual`: `decideCommands` trả null, rule engine im lặng; admin điều khiển tay qua `POST /api/control` (chỉ khi mode = manual, ngược lại 409 vì rule engine chạy lại mỗi ~5 s sẽ ghi đè).
- Lệnh tay thiếu trường thì giữ giá trị của lệnh gần nhất (mặc định an toàn: fan OFF, alarm OFF, power ON).
- Khi publish lỗi, cache lệnh được hoàn lại để lần sau thử lại.

Firmware dự phòng khi mất mạng:
- Relay OFF ngay khi khởi động.
- Wi-Fi thử lại mỗi 10 s, MQTT mỗi 5 s, không chặn (dùng `millis()`); cảm biến vẫn đọc và in Serial.
- Mất MQTT hơn 30 s (`OFFLINE_FALLBACK_MS`): relay ON nếu nhiệt độ > 45 °C (`FALLBACK_FAN_TEMP_C`) hoặc có rò nước, ngược lại OFF. DHT22 lỗi: chỉ xét rò nước.
- Nối lại: broker gửi lệnh retained cuối, relay theo lệnh đó, ESP32 ack.

## 8. Lý do chọn công nghệ

- ESP32: có Wi-Fi tích hợp, đủ GPIO + TLS, rẻ, dùng được Arduino IDE; đánh đổi: chỉ Wi-Fi 2,4 GHz, nguồn 3,3 V nên cần relay module và nguồn 5 V riêng.
- MQTT thay vì HTTP: nhẹ, publish/subscribe một-nhiều (backend và dashboard cùng nhận telemetry), có retain + LWT để biết thiết bị sống/chết và phục hồi trạng thái relay, QoS 1 cho lệnh; HTTP phải polling và không có LWT/retain sẵn.
- EMQX Cloud thay vì tự dựng broker: không phải vận hành/vá/cấp TLS cho broker, có sẵn WSS cho trình duyệt; đánh đổi: phụ thuộc dịch vụ ngoài, giới hạn gói (gói cụ thể: chưa xác minh trong code).
- Node.js/Express: cùng ngôn ngữ JS với frontend, xử lý I/O bất đồng bộ phù hợp MQTT + HTTP trong một tiến trình; đánh đổi: rule engine và API chung một tiến trình (một điểm lỗi).
- MongoDB Atlas M0: miễn phí, document JSON, TTL; đánh đổi: M0 có giới hạn dung lượng/hiệu năng (con số chưa xác minh trong code), phải whitelist IP của EC2.
- AWS EC2 (t3.micro, Singapore) + Caddy: Caddy tự cấp và gia hạn chứng chỉ miễn phí, cấu hình `reverse_proxy` một dòng; cùng vùng với Atlas để giảm trễ; chi phí chính là EC2 (~10 $/tháng theo docs/deploy.md); Elastic IP phải release khi xóa.
- JWT + bcrypt: phi trạng thái, không cần lưu session phía server, phù hợp REST; đánh đổi: không thu hồi token trước hạn 1 giờ (suy luận).
- Giới hạn đăng nhập sai lưu trong bộ nhớ: đơn giản, nhưng mất khi restart (ghi trong code).

## 9. Hạn chế thật

- Firmware bỏ qua `power`: callback chỉ đọc `fan` và `alarm`; rule 4 (cắt nguồn) không có cơ cấu chấp hành. API `/control` cố ý không nhận `power`.
- Một relay dùng chung: relay ON nếu fan HOẶC alarm ON, nên không tắt riêng được quạt hay còi; không phân biệt được tải nào đang chạy.
- Ngưỡng dự phòng 45 °C cứng trong firmware (`FALLBACK_FAN_TEMP_C`): lý do là mất mạng thì ESP32 không lấy được ngưỡng từ backend (suy luận từ cơ chế); trùng ngưỡng mặc định, nên nếu admin đổi `fan_temp_threshold` thì hai nơi lệch nhau cho tới khi nạp lại firmware.
- Frontend nối thẳng broker (WSS) bằng tài khoản chỉ-subscribe (theo yêu cầu đề bài; không đọc thông tin đăng nhập): thông tin kết nối nằm trong mã phía trình duyệt nên ai mở DevTools cũng thấy; dữ liệu realtime không qua kiểm soát JWT của backend.
- Độ trễ đo qua lệnh retained bao gồm cả thời gian ESP32 offline (docs/latency.md): phải đo khi mạng ổn định, nếu không số p95/max bị lệch.
- DHT22 giá trị > 80 °C nằm ngoài dải đo của datasheet (-40..80): backend loại bỏ bản tin đó (cả rule engine không chạy), nên test "nung nóng" quá 80 °C không kích rule; firmware không lọc dải nhiệt, chỉ lọc NaN và độ ẩm ngoài 0..100.
- Firmware gọi `setInsecure()`: TLS có mã hóa nhưng không kiểm tra chứng chỉ broker (nguy cơ man-in-the-middle).
- Telemetry và ack publish QoS 0: có thể mất bản tin; lệnh QoS 1 nhưng không có cơ chế gửi lại ở tầng ứng dụng ngoài retain.
- Telemetry bị loại không báo lại cho thiết bị (chỉ ghi log backend); không có cảnh báo khi thiết bị im lặng ngoài LWT.
- Rate limit đăng nhập nằm trong bộ nhớ, mất khi restart và không dùng chung nếu chạy nhiều tiến trình.
- `/api/register` mở cho mọi người (luôn tạo role `user`); admin tạo bằng script `Backend/scripts/createAdmin.js`.
- Mất kết nối Atlas ban đầu thì backend `process.exit(1)` rồi systemd chạy lại sau 5 s (docs/deploy.md).
- Một thiết bị cố định (topic `rack01/*`), `SensorData` không có trường định danh thiết bị: chưa mở rộng nhiều rack (suy luận).
- `Frontend/app.js` đang có thay đổi chưa commit và còn dòng `setInterval(generateFakeData, 2000)`; chưa xác minh dashboard có gọi `/api/history` hay không (Trí tự kiểm lại trước khi viết phần giao diện).
