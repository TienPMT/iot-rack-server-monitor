# Cài đặt và triển khai

## Môi trường phát triển

Nhóm viết backend bằng Node.js và dùng Arduino IDE cho firmware. Bảng 4.1 liệt kê các công cụ chính và phiên bản.

Bảng 4.1: Công cụ và thư viện sử dụng

| Thành phần | Phiên bản | Vai trò |
|---|---|---|
| Node.js | 24 LTS trên máy chủ, tối thiểu 20.19 | Chạy backend |
| Express | 5.2 | REST API và phục vụ file tĩnh của giao diện |
| Mongoose | 9.11 | Mô hình dữ liệu cho MongoDB |
| mqtt (mqtt.js) | 5.16 | Backend kết nối EMQX Cloud qua MQTT/TLS |
| jsonwebtoken, bcryptjs | 9.0, 3.0 | Cấp token JWT và băm mật khẩu |
| node:test | có sẵn trong Node.js | 114 test tự động, không cần thư viện thêm |
| Arduino IDE | bản AppImage trên Ubuntu | Biên dịch và nạp firmware cho board ESP32 Dev Module |
| PubSubClient, ArduinoJson 6, DHT sensor library | PubSubClient từ 2.8 | MQTT, đóng gói JSON, đọc DHT22 |

Mọi lệnh chạy đều nằm trong `package.json`. Lệnh `npm install` cài thư viện, `npm start` chạy backend và `npm test` chạy bộ test. Backend đọc cấu hình từ biến môi trường, và khi thiếu biến nào thì dừng ngay với thông báo nêu tên biến đó. Cách này giúp không phải ghi mật khẩu vào mã nguồn.

## Cấu trúc mã nguồn backend

Backend chia theo lớp. Controller chỉ nhận request và trả response. Logic nghiệp vụ nằm ở `services` và `utils`. Cây thư mục như sau.

```
Backend/
  server.js       khởi động: Mongo, MQTT, rồi mở cổng
  app.js          tạo app Express, không kèm DB hay MQTT
  config/         đọc và kiểm tra biến môi trường, kết nối Mongo
  controllers/    auth, data, rules, control, metrics, device
  middlewares/    kiểm tra JWT, quyền admin, giới hạn đăng nhập
  models/         5 model: User, SensorData, RuleConfig,
                  LatencySample, DeviceStatusEvent
  routes/         bảng định tuyến /api
  services/       mqttService, ruleEngine, controlPublisher,
                  latencyService, deviceStatus
  scripts/        createAdmin.js
  utils/          hàm thuần: kiểm tra dữ liệu, thời gian, thống kê
  tests/          11 file test (node:test)
```

Việc tách `app.js` khỏi `server.js` cho phép test dựng app trên cổng ngẫu nhiên mà không cần broker. Các hàm quan trọng như `decideCommands` hay `validateTelemetry` là hàm thuần, nên test bằng dữ liệu giả rất nhanh. Bộ test gồm 114 test và nhóm sẽ tổng hợp ở chương 6.

## Các đoạn mã then chốt

### Backend

Đoạn thứ nhất là hàm quyết định lệnh của rule engine. Hàm nhận số đo và cấu hình, rồi trả về bộ ba lệnh. Hàm không đụng tới mạng hay cơ sở dữ liệu nên dễ kiểm thử. Ở chế độ `manual` hàm trả `null` để rule engine im lặng.

```js
const decideCommands = (payload, config) => {
  if (config.mode === 'manual') return null;
  const { temperature, humidity, water_leak: leak } = payload;
  const isLeak = Boolean(leak);
  const fanOn = config.fan_rule_enabled
    && temperature > config.fan_temp_threshold;
  const leakAlarm = config.leak_alarm_enabled && isLeak;
  const humidityAlarm = config.humidity_alarm_enabled
    && humidity > config.humidity_alert_threshold;
  const powerOff = config.critical_power_enabled
    && isLeak && temperature > config.critical_temp_threshold;
  return {
    fan: fanOn ? 'ON' : 'OFF',
    alarm: leakAlarm || humidityAlarm ? 'ON' : 'OFF',
    power: powerOff ? 'OFF' : 'ON'
  };
};
```

Đoạn thứ hai nằm trong `controlPublisher`. Backend nhận telemetry mỗi 5 giây, nhưng chỉ publish khi lệnh khác lệnh đã gửi gần nhất. Lệnh gửi với QoS 1 và cờ retained để thiết bị nối lại vẫn nhận được lệnh cuối. Nếu publish báo lỗi, hàm trả cache về giá trị cũ để lần sau thử lại. Nhóm thêm điều kiện `lastCmdId`, vì một lỗi đến muộn không được xóa mất lệnh mới hơn (xem mục 4.7).

```js
const commands = { ...DEFAULT_COMMANDS, ...(lastCommands || {}),
                   ...cmds };
if (lastCommands && sameCommands(lastCommands, commands))
  return false;
const previous = lastCommands;
lastCommands = commands;
const payload = buildPayload(commands); // thêm cmd_id, sent_at
lastCmdId = payload.cmd_id;
client.publish(CONTROL_TOPIC, JSON.stringify(payload),
  { qos: 1, retain: true }, (err) => {
    if (!err) return;
    if (lastCmdId !== payload.cmd_id) return; // đã có lệnh mới hơn
    lastCommands = previous; // lỗi thật thì gửi lại lần sau
  });
```

Đoạn thứ ba kiểm tra telemetry trước khi lưu. Bản tin sai kiểu hoặc ngoài dải đo của DHT22 bị bỏ, không vào cơ sở dữ liệu và không kích rule engine. Hàm chỉ trả danh sách lỗi, không in lại giá trị thô.

```js
const checkRange = (value, field, min, max, errors) => {
  if (!isFiniteNumber(value)) {
    errors.push(`${field} phai la so huu han`);
  } else if (value < min || value > max) {
    errors.push(`${field} ngoai khoang ${min}..${max}`);
  }
};
// ...
checkRange(payload.temperature, 'temperature', -40, 80, errors);
checkRange(payload.humidity, 'humidity', 0, 100, errors);
if (typeof payload.water_leak !== 'boolean') {
  errors.push('water_leak phai la boolean');
}
```

Đoạn thứ tư là phần gom điểm của API lịch sử. Khi một khoảng thời gian có hơn 500 bản ghi, backend gom theo bucket thời gian để biểu đồ không phải vẽ hàng chục nghìn điểm. Nhiệt độ và độ ẩm lấy trung bình. Cờ rò nước lấy giá trị lớn nhất, nghĩa là bucket có ít nhất một lần rò thì coi là có rò. Kích thước bucket bằng `ceil(range / 499)` để kết quả không vượt 500 điểm.

```js
SensorData.aggregate([
  { $match: { timestamp: { $gte: since } } },
  { $group: {
      _id: { $subtract: [ts, { $mod: [ts, size] }] },
      temperature: { $avg: '$temperature' },
      humidity: { $avg: '$humidity' },
      water_leak: { $max: { $cond: [
        { $eq: ['$water_leak', true] }, 1, 0] } }
  } },
  { $sort: { _id: 1 } }
])
```

Đoạn cuối xử lý trạng thái thiết bị. Hàm thuần `buildStatusEvent` bỏ qua trạng thái sai hoặc trùng với sự kiện trước. Khi thiết bị trở lại `online` sau `offline`, hàm tính luôn thời gian mất kết nối. Bản tin trạng thái có thể đến sát nhau, nên hàm ghi `recordStatus` xếp chúng vào một hàng đợi để mỗi lần ghi đọc đúng sự kiện trước nó.

```js
const buildStatusEvent = (last, rawStatus, at) => {
  const status = typeof rawStatus === 'string'
    ? rawStatus.trim() : '';
  if (!VALID_STATUSES.includes(status)) return null;
  if (last && last.status === status) return null;
  let offlineDuration = null;
  if (status === STATUS_ONLINE && last
      && last.status === STATUS_OFFLINE) {
    offlineDuration = Math.max(0,
      at.getTime() - new Date(last.at).getTime());
  }
  return { status, at, offline_duration_ms: offlineDuration };
};
```

### Firmware

Firmware phải chạy được cả khi mất mạng, vì tủ rack vẫn cần được bảo vệ. Nhóm tránh `delay()` trong vòng nối lại, vì `delay()` chặn cả `loop()` và ESP32 sẽ không đọc cảm biến. Thay vào đó mỗi vòng `loop()` chỉ kiểm tra xem đã đến lúc thử lại chưa, bằng bộ đếm thời gian `millis()`. Bảng 4.2 nêu các mốc thời gian.

Bảng 4.2: Các mốc thời gian chịu lỗi của firmware

| Hằng số | Giá trị | Ý nghĩa |
|---|---|---|
| `interval` | 5 s | Chu kỳ đọc cảm biến và gửi telemetry |
| `WIFI_RETRY_MS` | 10 s | Khoảng cách giữa hai lần thử nối lại Wi-Fi |
| `MQTT_RETRY_MS` | 5 s | Khoảng cách giữa hai lần thử nối lại MQTT, chỉ khi đã có Wi-Fi |
| `OFFLINE_FALLBACK_MS` | 30 s | Mất MQTT lâu hơn mốc này thì dùng luật dự phòng tại chỗ |
| `FALLBACK_FAN_TEMP_C` | 45 °C | Ngưỡng nhiệt của luật dự phòng, trùng ngưỡng quạt mặc định |

Hàm `maintainMqtt` thử kết nối với một tin LWT (Last Will and Testament, tin "di chúc" mà broker tự phát khi thiết bị mất kết nối đột ngột). Tin này có nội dung `offline`, QoS 1 và cờ retained. Khi kết nối thành công, thiết bị publish `online` và đăng ký lại topic điều khiển.

```cpp
void maintainMqtt(unsigned long now) {
  if (client.connected()) { lastMqttUpMs = now; return; }
  if (WiFi.status() != WL_CONNECTED) return;
  if (now - lastMqttAttempt < MQTT_RETRY_MS) return;
  lastMqttAttempt = now;
  if (client.connect("ESP32_Rack01", mqtt_user, mqtt_pass,
                     topic_status, 1, true, "offline")) {
    client.publish(topic_status, "online", true);
    client.subscribe(topic_control); // nhận lại lệnh retained
    lastMqttUpMs = now;
  }
}
```

Dòng `client.subscribe(topic_control)` có tác dụng lớn. Lệnh điều khiển cuối cùng được lưu retained trên broker, nên ngay sau khi nối lại, ESP32 nhận lệnh đó và đưa relay về đúng trạng thái backend muốn. Sau khi đặt relay, hàm `callback` gọi `sendAck` để gửi lại `cmd_id` trên topic ack. Backend dùng bản tin này để tính độ trễ lệnh.

Khi mất MQTT quá 30 giây, firmware tự quyết định bằng luật dự phòng. Relay bật nếu nhiệt độ vượt 45 °C hoặc có rò nước. Nếu DHT22 đọc lỗi thì chỉ xét rò nước. Relay luôn ở trạng thái tắt khi vừa khởi động, rồi mới nhận lệnh retained.

```cpp
bool mqttOfflineTooLong(unsigned long now) {
  return !client.connected()
    && (now - lastMqttUpMs >= OFFLINE_FALLBACK_MS);
}

void applyOfflineFallback(float temp, bool leak) {
  bool needRelay = (temp > FALLBACK_FAN_TEMP_C) || leak;
  setRelay(needRelay);
}
```

Mốc 30 giây giúp vài lần chập chờn ngắn không làm relay bật tắt liên tục. Khi có mạng, backend vẫn là nơi quyết định chính.

<!-- owner: tuan -->
### Frontend

[Tuấn viết: đoạn mã then chốt của dashboard kèm giải thích ngắn.]

<!-- owner: tien -->
## Quá trình lắp ráp phần cứng

[Tiến viết: các bước lắp ráp, ảnh thật từng bước.]

<!-- owner: tri -->
## Triển khai lên máy chủ đám mây

Nhóm cần backend chạy liên tục nhiều ngày để có dữ liệu thật cho báo cáo. Vì vậy nhóm triển khai backend lên AWS thay vì chạy trên laptop. Sơ đồ ở Hình 2.1 cho thấy các thành phần. Phần này nêu các bước cài đặt, không ghi địa chỉ hay thông tin đăng nhập.

Máy chủ là một máy EC2 loại t3.micro (1 GB RAM) chạy Ubuntu 24.04, vùng Singapore, cùng vùng với MongoDB Atlas và EMQX Cloud để giảm độ trễ. Máy có địa chỉ IP cố định (Elastic IP). Tường lửa (Security Group) mở ba cổng. Cổng 22 chỉ cho địa chỉ của máy quản trị. Cổng 80 và 443 mở cho mọi nơi. Cổng 3000 của Node.js không mở ra ngoài, nên mọi truy cập đều đi qua Caddy. Do RAM nhỏ, nhóm tạo thêm 1 GB swap để `npm install` không bị dừng giữa chừng.

Cấu hình bí mật nằm trong một file môi trường chỉ có quyền đọc của root (`chmod 600`), đặt ngoài thư mục mã nguồn. File gồm sáu biến: `MONGO_URI`, `JWT_SECRET`, `MQTT_URL`, `MQTT_USER`, `MQTT_PASS` và `PORT`. Giá trị được gõ trực tiếp trên máy chủ và không nằm trong git.

Backend chạy như một dịch vụ systemd. File dịch vụ nạp biến môi trường bằng `EnvironmentFile` và bật `Restart=always`. Nếu backend thoát vì lỗi, chẳng hạn không nối được Atlas lúc khởi động, systemd chạy lại sau 5 giây. Máy khởi động lại cũng tự chạy dịch vụ.

```ini
[Service]
User=ubuntu
WorkingDirectory=<thư-mục-dự-án>
EnvironmentFile=/etc/rack-monitor/env
ExecStart=/usr/bin/node Backend/server.js
Restart=always
RestartSec=5
```

Caddy đứng trước backend làm reverse proxy (máy chủ trung gian nhận request rồi chuyển vào Node.js). Caddy tự xin và gia hạn chứng chỉ HTTPS miễn phí. Nhóm không có tên miền riêng, nên dùng một dịch vụ DNS miễn phí trả về địa chỉ IP có sẵn trong tên miền. Cấu hình chỉ cần hai dòng có nghĩa.

```
<tên-miền> {
    reverse_proxy localhost:3000
}
```

MongoDB Atlas dùng gói M0 miễn phí. Nhóm tạo một tài khoản riêng cho backend với quyền đọc ghi trên một cơ sở dữ liệu, và chỉ cho phép địa chỉ IP của máy EC2 trong danh sách truy cập mạng. Không mở `0.0.0.0/0`.

Tài khoản admin đầu tiên không thể tạo qua `/api/register`, vì API này luôn tạo vai trò `user`. Nhóm tạo admin bằng script `createAdmin.js`, chạy trên máy chủ. Vì máy chủ không có file `.env`, lệnh phải nạp file môi trường của systemd bằng cờ `--env-file`. Tên và mật khẩu admin được đặt ngay trước lệnh nên chỉ tồn tại cho lệnh đó. Script chạy lại nhiều lần vẫn an toàn, vì nó báo `unchanged` khi tài khoản đã đúng.

```
sudo ADMIN_USERNAME=<tên> ADMIN_PASSWORD='<mật khẩu>' \
  node --env-file=/etc/rack-monitor/env Backend/scripts/createAdmin.js
```

Cập nhật mã mới gồm bốn bước: `git pull`, `npm install --omit=dev`, `systemctl restart` rồi xem log bằng `journalctl`. Dữ liệu trong Atlas giữ nguyên. Nhóm chỉ thêm trường mới và không đổi hay xóa trường cũ, để dữ liệu đã thu vẫn đọc được.

## Hiệu chuẩn cảm biến

DHT22 có sai số xuất xưởng khoảng ±0,5 °C với nhiệt độ và ±2 đến 5 %RH với độ ẩm. Mỗi con lệch một kiểu, nên nhóm đo so với thiết bị chuẩn rồi bù vào firmware. Firmware có hai hằng số `TEMP_OFFSET_C` và `HUM_OFFSET_PCT`. Giá trị gửi đi bằng giá trị thô cộng offset, làm tròn đến 0,1. Độ ẩm sau khi bù được giới hạn trong 0 đến 100 %. Hiện cả hai offset bằng 0, nên số trong cơ sở dữ liệu là số thô. Nhóm dùng chính số thô đó để tính hệ số.

Phương pháp gồm bốn bước:

- Nạp firmware với offset bằng 0. Đặt DHT22 sát nhiệt ẩm kế điện tử chuẩn, tránh gió, nắng và tay người, rồi chờ 15 phút cho ổn định.
- Ghi 10 cặp số, mỗi phút một cặp, gồm số của thiết bị chuẩn và số của DHT22.
- Tính độ lệch mỗi lần bằng giá trị chuẩn trừ giá trị DHT22. Lấy trung bình 10 lần, làm tròn 0,1, đó là offset.
- Điền offset vào firmware và nạp lại. Đo thêm 3 lần để xác nhận độ lệch còn không quá 0,3 °C và 2 %RH.

Nếu chưa có ẩm kế chuẩn, nhóm dùng cách hũ muối cho độ ẩm. Không khí trong hũ kín chứa muối ẩm giữ khoảng 75 %RH ở nhiệt độ phòng. Khi đó `HUM_OFFSET_PCT` bằng 75 trừ số DHT22 đọc được. Với cảm biến nước, module chỉ báo có hoặc không có nước, nên hiệu chuẩn là chỉnh ngưỡng bằng biến trở trên module. Nhóm thử 5 lần khô và ướt rồi ghi số lần đúng.

Bảng 4.3: Kết quả hiệu chuẩn DHT22

| Lần | Nhiệt chuẩn (°C) | DHT22 (°C) | Lệch (°C) | Ẩm chuẩn (%) | DHT22 (%) | Lệch (%) |
|---|---|---|---|---|---|---|
| 1 | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| ... | ... | ... | ... | ... | ... | ... |
| 10 | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| Trung bình | | | [điền sau: offset nhiệt] | | | [điền sau: offset ẩm] |

Thiết bị chuẩn dùng và sai số theo hãng: [điền sau: tên thiết bị, sai số]. Kết quả đo xác nhận sau khi bù: [điền sau: độ lệch còn lại].

## Các lỗi đã gặp và cách khắc phục

Bảng 4.4 tổng hợp các vấn đề nhóm gặp khi cài đặt, vận hành và rà soát mã. Các lỗi ở nửa sau do một lượt review mã cuối giai đoạn làm backend tìm ra. Nhóm viết test tái hiện lỗi trước, rồi mới sửa.

Bảng 4.4: Vấn đề gặp phải và cách khắc phục

| Vấn đề | Nguyên nhân | Cách khắc phục |
|---|---|---|
| Arduino IDE bản AppImage không chạy trên Ubuntu 26.04 | Thiếu thư viện `libfuse.so.2` mà AppImage cần để tự gắn hệ thống file | Giải nén bằng `--appimage-extract` rồi chạy với `--no-sandbox`. Cách khác là cài gói `libfuse2t64` |
| Lệnh `npm run create-admin` trên máy chủ báo thiếu biến môi trường | Máy chủ không có file `.env`. Biến nằm trong file của systemd | Chạy `node --env-file=...` với `sudo`. Không dùng `source`, vì `MONGO_URI` chứa ký tự `&` làm cắt dòng lệnh |
| Đổi Wi-Fi nên mất khoảng 13 giờ dữ liệu (từ 01:32 đến 14:32 UTC ngày 16/11) | ESP32 chưa được nạp lại thông tin Wi-Fi mới, nên không gửi được telemetry | Sửa Wi-Fi trong firmware rồi nạp lại. Từ đó đặt mạch chạy liên tục bằng củ sạc 5 V |
| Lỗi publish đến muộn xóa mất lệnh mới hơn trong cache | Callback lỗi hoàn lại cache cũ dù đã có lệnh khác được gửi sau | So sánh `cmd_id` của lệnh lỗi với lệnh gần nhất, khác nhau thì không hoàn lại |
| Sau khi khởi động lại backend, lệnh tay thiếu trường có thể tắt nhầm còi | Cache lệnh trống nên trường thiếu nhận giá trị mặc định OFF | Sau restart, `POST /api/control` phải gửi đủ `fan` và `alarm`, thiếu thì trả 400 |
| Tự đăng ký trước tên tài khoản quản trị rồi chiếm quyền khi script nâng quyền | Script nâng quyền nhưng giữ mật khẩu cũ của người đăng ký | Khi nâng quyền, script đặt lại mật khẩu theo `ADMIN_PASSWORD` |
| Gửi 200 request đăng nhập song song vẫn vượt giới hạn 5 lần | Bộ đếm chỉ tăng sau khi response xong, nên các request cùng lúc đều thấy 0 lần sai | Đếm ngay khi request bắt đầu, giới hạn độ dài tên và số khóa lưu trong bộ nhớ |
| Có thể tạo hai document cấu hình luật | Đọc rồi mới tạo, giữa hai bước có khe hở khi hai lần gọi đồng thời | Thêm trường `singleton` với unique index, dùng upsert, bên gặp lỗi E11000 thì đọc lại |
| Body request không phải JSON trả lỗi 500 | Express 5 để `req.body` là `undefined` | Dùng `req.body ?? {}` nên trả 400 |
| Hai sự kiện online và offline đến sát nhau, một cái bị coi là trùng | Hai handler chạy song song cùng đọc sự kiện trước | Xếp việc ghi vào hàng đợi, ghi lần lượt |

Còn hai hạn chế nhóm chưa sửa và ghi rõ để người đọc biết. Thứ nhất, kết nối TLS của firmware có thể chặn vài giây mỗi lần thử, trong lúc đó ESP32 không đọc cảm biến. Thứ hai, lệnh retained gửi lại sau khi thiết bị nối lại bị tính cả thời gian offline vào độ trễ, nên phép đo độ trễ phải làm khi mạng ổn định.
