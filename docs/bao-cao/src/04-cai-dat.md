# Cài đặt và triển khai

## Môi trường và cấu trúc mã nguồn

Nhóm viết backend bằng Node.js 24 LTS (tối thiểu 20.19) với Express 5.2, Mongoose 9.11 và mqtt.js 5.16, firmware biên dịch bằng Arduino IDE cho board ESP32 Dev Module (bảng phiên bản ở Phụ lục G.7). Lệnh chạy nằm trong `package.json`: `npm install`, `npm start` và `npm test` (123 test tự động). Backend đọc cấu hình từ biến môi trường và dừng ngay, nêu tên biến, khi thiếu biến nào, nên không ghi mật khẩu vào mã nguồn.

Backend chia theo lớp: controller chỉ nhận request và trả response, logic nằm ở `services` và `utils`. Tách `app.js` khỏi `server.js` cho phép test dựng app trên cổng ngẫu nhiên mà không cần broker, và các hàm như `decideCommands` hay `validateTelemetry` là hàm thuần nên test bằng dữ liệu giả rất nhanh. Cây thư mục nằm ở Phụ lục G.7.

## Các đoạn mã then chốt

Phần này giữ hai đoạn quan trọng nhất, các đoạn còn lại nằm ở Phụ lục G.8.

### Backend

Hàm quyết định lệnh của rule engine không đụng tới mạng hay cơ sở dữ liệu nên dễ kiểm thử. Ở chế độ `manual` hàm trả `null`.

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

### Firmware

Firmware phải chạy được cả khi mất mạng vì tủ rack vẫn cần được bảo vệ. Nhóm tránh `delay()` trong vòng nối lại vì nó chặn `loop()` và ESP32 không đọc cảm biến, nên mỗi vòng chỉ kiểm tra `millis()` xem đã đến lúc thử lại chưa. Bảng 4.1 nêu các mốc thời gian.

Bảng 4.1: Các mốc thời gian chịu lỗi của firmware

| Hằng số | Giá trị | Ý nghĩa |
|---|---|---|
| `interval` | 5 s | Chu kỳ đọc cảm biến và gửi telemetry |
| `WIFI_RETRY_MS` | 10 s | Khoảng cách giữa hai lần thử nối lại Wi-Fi |
| `MQTT_RETRY_MS` | 5 s | Khoảng cách giữa hai lần thử nối lại MQTT, chỉ khi đã có Wi-Fi |
| `OFFLINE_FALLBACK_MS` | 30 s | Mất MQTT lâu hơn mốc này thì dùng luật dự phòng tại chỗ |
| `FALLBACK_FAN_TEMP_C` | 45 °C | Ngưỡng nhiệt của luật dự phòng, trùng ngưỡng quạt mặc định |

Khi nối lại MQTT, ESP32 đăng ký lại topic điều khiển và nhận lệnh retained cuối, nên relay về đúng trạng thái backend muốn (Phụ lục G.8). Khi mất MQTT quá 30 giây, firmware dùng luật dự phòng: relay bật nếu nhiệt độ vượt 45 °C hoặc có rò nước, và chỉ xét rò nước nếu DHT22 đọc lỗi. Relay luôn tắt khi khởi động. Mốc 30 giây giúp vài lần chập chờn ngắn không làm relay bật tắt liên tục.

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

<!-- owner: tuan -->
### Frontend

[Tuấn viết: đoạn mã then chốt của dashboard kèm giải thích ngắn.]

<!-- owner: tien -->
## Quá trình lắp ráp phần cứng

Nhóm kiểm thử độc lập từng khối trước khi ghép tổng thể qua năm bước thực tế:

- **Bước 1:** Gắn đầu cái DC5521 vào dây chia nguồn, cấp 12 V từ Adapter JSY-1230 vào module LM2596S không tải, đo xác nhận ngõ ra đạt đúng 5,0 V DC bằng đồng hồ vạn năng rồi thử lẻ quạt và đèn còi ở 12 V.
- **Bước 2:** Cắm lệch bo ESP32 30 chân sát mép rãnh giữa bảng mạch thử MB-102 như Hình 4.1 để hàng chân VIN, GND, 3V3, D23 xuống bảng, còn hàng chân D34, D26 nhô ra ngoài cắm dây bẹ cái. Toàn bộ dải +5,0 V, +3,3 V và GND chung đặt gọn trên cùng một nửa bảng tránh điểm ngắt giữa bảng.

![Hình 4.1: Bố trí lệch mép bo ESP32 30 chân và quy hoạch dải nguồn trên Breadboard MB-102](tien-3.jpg)

- **Bước 3:** Cấp nguồn +3,3 V và GND cho hai cảm biến theo Hình 4.2, nối DATA của DHT22 vào D23 và DO của LM393 vào D34. Khi bản cực khô, nhóm chỉnh biến trở LM393 tới điểm đèn báo vừa tắt rồi nhỏ nước thử để xác nhận mạch lật trạng thái ngay.

![Hình 4.2: Kết nối cảm biến nhiệt ẩm DHT22 và bộ cảm biến mưa LM393 vào ESP32](tien-4.jpg)

- **Bước 4:** Đặt cầu cắm kích mức cao trên relay, nối DC+ vào +5,0 V, IN vào D26, nhánh +12 V vào COM và tải vào NO. Ở lần cấp điện đầu tải chạy liên tục, nhóm đo loại trừ phát hiện đấu nhầm sang cực thường đóng NC kèm bản tin bật cũ lưu trên broker nên chuyển lại sang cực NO và xóa bản tin cũ.
- **Bước 5:** Rút trước Adapter 12 V và dây VIN để chống xung đột nguồn rồi nạp firmware qua cáp Micro USB ở tốc độ 115200 baud. Khi mạch gửi dữ liệu ổn định mỗi 5 giây như Hình 4.3, nhóm cố định gọn vào hộp thoáng khí chỗ LM2596S và đưa đầu dò ra vị trí đo.

![Hình 4.3: Đấu nối cụm chấp hành Relay 5 V với tải 12 V và toàn mạch hoạt động thực tế](tien-5.jpg)

<!-- owner: tri -->
## Triển khai lên máy chủ đám mây

Nhóm cần backend chạy liên tục nhiều ngày để có dữ liệu thật, nên triển khai lên AWS thay vì chạy trên laptop (Hình 2.1). Phần này không ghi địa chỉ hay thông tin đăng nhập.

Máy chủ là EC2 `t3.micro` (1 GB RAM) chạy Ubuntu 24.04 ở Singapore, cùng vùng với Atlas và EMQX. Security Group chỉ mở cổng 22 cho máy quản trị, cổng 80 và 443 cho mọi nơi, cổng 3000 của Node.js không mở. Do RAM nhỏ, nhóm thêm 1 GB swap để `npm install` không bị dừng. Cấu hình bí mật gồm sáu biến `MONGO_URI`, `JWT_SECRET`, `MQTT_URL`, `MQTT_USER`, `MQTT_PASS`, `PORT` nằm trong một file môi trường chỉ root đọc được (`chmod 600`), ngoài thư mục mã nguồn và git.

Backend chạy như dịch vụ systemd với `Restart=always`, tự chạy lại sau 5 giây khi lỗi và khi máy khởi động lại. Caddy đứng trước làm reverse proxy và tự cấp chứng chỉ HTTPS. Atlas M0 dùng tài khoản riêng cho backend, danh sách truy cập chỉ có địa chỉ máy EC2, không mở `0.0.0.0/0`. Tài khoản admin đầu tiên tạo bằng script `createAdmin.js` trên máy chủ vì `/api/register` luôn tạo vai trò `user`, chạy lại nhiều lần vẫn an toàn. Cập nhật mã gồm `git pull`, `npm install --omit=dev`, `systemctl restart` và xem log bằng `journalctl`, dữ liệu trong Atlas giữ nguyên. Mẫu file systemd, Caddy và lệnh tạo admin nằm ở Phụ lục G.9.

## Hiệu chuẩn cảm biến

DHT22 có sai số xuất xưởng khoảng ±0,5 °C với nhiệt độ và ±2 đến 5 %RH với độ ẩm. Nhóm đo so với thiết bị chuẩn rồi bù vào firmware bằng hai hằng số `TEMP_OFFSET_C` và `HUM_OFFSET_PCT`. Giá trị gửi đi bằng giá trị thô cộng offset, làm tròn 0,1, độ ẩm giới hạn 0 đến 100 %. Hiện cả hai offset bằng 0, nên số trong cơ sở dữ liệu là số thô.

Phương pháp: đặt DHT22 sát nhiệt ẩm kế chuẩn, chờ 15 phút, ghi 10 cặp số mỗi phút một cặp, lấy trung bình độ lệch (chuẩn trừ DHT22) làm offset, nạp lại firmware rồi đo thêm 3 lần. Độ lệch còn lại phải không quá 0,3 °C và 2 %RH. Các bước chi tiết, cách hũ muối và cách thử cảm biến nước nằm ở Phụ lục G.10.

Bảng 4.2: Kết quả hiệu chuẩn DHT22

| Lần | Nhiệt chuẩn (°C) | DHT22 (°C) | Lệch (°C) | Ẩm chuẩn (%) | DHT22 (%) | Lệch (%) |
|---|---|---|---|---|---|---|
| 1 | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| ... | ... | ... | ... | ... | ... | ... |
| 10 | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] | [điền sau] |
| Trung bình | | | [điền sau: offset nhiệt] | | | [điền sau: offset ẩm] |

Thiết bị chuẩn dùng và sai số theo hãng: [điền sau: tên thiết bị, sai số]. Kết quả đo xác nhận sau khi bù: [điền sau: độ lệch còn lại].

## Các lỗi đã gặp và cách khắc phục

Bảng 4.3 tổng hợp các vấn đề gặp khi cài đặt, vận hành và rà soát mã, năm vấn đề còn lại ở Bảng G.5. Với các lỗi của backend do review mã tìm ra, nhóm viết test tái hiện lỗi trước rồi mới sửa.

Bảng 4.3: Vấn đề gặp phải và cách khắc phục

| Vấn đề | Nguyên nhân | Cách khắc phục |
|---|---|---|
| Arduino IDE bản AppImage không chạy trên Ubuntu 26.04 | Thiếu thư viện `libfuse.so.2` mà AppImage cần để tự gắn hệ thống file | Giải nén bằng `--appimage-extract` rồi chạy với `--no-sandbox`. Cách khác là cài gói `libfuse2t64` |
| Đổi Wi-Fi nên mất khoảng 13 giờ dữ liệu | ESP32 chưa được nạp lại thông tin Wi-Fi mới, nên không gửi được telemetry | Sửa Wi-Fi trong firmware rồi nạp lại. Từ đó đặt mạch chạy liên tục bằng củ sạc 5 V |
| Lỗi publish đến muộn xóa mất lệnh mới hơn trong cache | Callback lỗi hoàn lại cache cũ dù đã có lệnh khác được gửi sau | So sánh `cmd_id` của lệnh lỗi với lệnh gần nhất, khác nhau thì không hoàn lại |
| Gửi 200 request đăng nhập song song vẫn vượt giới hạn 5 lần | Bộ đếm chỉ tăng sau khi response xong, nên các request cùng lúc đều thấy 0 lần sai | Đếm ngay khi request bắt đầu, giới hạn độ dài tên và số khóa lưu trong bộ nhớ |
| Có thể tạo hai document cấu hình luật | Đọc rồi mới tạo, giữa hai bước có khe hở khi hai lần gọi đồng thời | Thêm trường `singleton` với unique index, dùng upsert, bên gặp lỗi E11000 thì đọc lại |

Hai hạn chế chưa sửa: kết nối TLS của firmware có thể chặn vài giây mỗi lần thử, lúc đó ESP32 không đọc cảm biến. Lệnh retained gửi lại sau khi nối lại bị tính cả thời gian offline vào độ trễ, nên phải đo độ trễ khi mạng ổn định.
