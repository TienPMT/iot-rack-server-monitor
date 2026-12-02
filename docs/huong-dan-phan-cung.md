# Hướng dẫn lắp ráp phần cứng ESP32 và quy tắc an toàn

Tài liệu này hướng dẫn từng bước đấu nối phần cứng cho hệ thống giám sát tủ rack server theo đúng sơ đồ [`../hardware/schematic/so-do-nguyen-ly.png`](../hardware/schematic/so-do-nguyen-ly.png) và bảng gán chân [`../hardware/pinout.md`](../hardware/pinout.md).

## 1. Chuẩn bị trước khi đấu nối

- Kiểm tra đầy đủ linh kiện theo [`../hardware/BOM.csv`](../hardware/BOM.csv): ESP32 NodeMCU 30 chân, Breadboard MB-102, DHT22, cảm biến mưa/nước LM393 kèm bản cực, Module Relay 5 V (kích mức cao), mạch hạ áp Buck LM2596S 5 V 3 A, Adapter 12 V 3 A, dây chia DC5521, quạt 12 V, đèn còi 12 V và dây bẹ 20 cm.
- **Quy tắc an toàn bắt buộc:** Luôn **rút nguồn 12 V** trước khi cắm/tháo bất kỳ dây jumper nào trên breadboard, và luôn **rút dây `VIN` + nguồn 12 V** trước khi cắm cáp Micro USB nạp firmware.

## 2. Quy trình lắp ráp 5 bước

### Bước 1: Kiểm tra khối nguồn 12 V và mạch hạ áp LM2596S (không tải)
1. Gắn đầu nối DC5521 cái kèm domino vào hai nhánh đầu ra của dây chia nguồn 1 ra 3.
2. Nối nhánh 2 (`+12 V`, `GND`) vào hai chân `IN+`, `IN-` của **LM2596S** (chưa nối tải ra ESP32 hay relay).
3. Cấp điện từ Adapter `12 V DC`, dùng đồng hồ vạn năng thang DCV `20 V` đo hai đầu `OUT+` và `OUT-` của LM2596S để xác nhận điện áp ra ổn định quanh **`5,0 V DC`**.
4. Rút điện Adapter, thử riêng quạt `HA8025M12S-Z` và đèn còi `AD16-22SM` với nguồn `12 V` để chắc chắn hai tải hoạt động bình thường.

### Bước 2: Bố trí ESP32 và quy hoạch dải nguồn trên Breadboard MB-102
1. Cắm lệch mép bo **ESP32 NodeMCU 30 chân** sát rãnh giữa của Breadboard MB-102 sao cho hàng chân **`VIN`, `GND`, `3V3`, `GPIO 23`** cắm xuống breadboard, còn hàng chân đối diện (`GPIO 34`, `GPIO 26`) nhô ra thuận tiện cắm dây bẹ cái.
2. Quy hoạch toàn bộ dải nguồn `+5,0 V`, `+3,3 V` và `Common GND` trên **cùng một nửa breadboard** để tránh đứt mạch tại điểm ngắt giữa của thanh nguồn MB-102.
3. Nối `OUT+` (`5,0 V`) của LM2596S vào dải `+5,0 V` (cấp cho `VIN` ESP32) và `OUT-` vào dải `GND` chung.

### Bước 3: Đấu nối cảm biến DHT22 và cảm biến rò nước LM393
1. Cấp nguồn `+3,3 V` (lấy từ chân `3V3` của ESP32) và `GND` chung cho cả **DHT22** và **LM393**.
2. Nối chân **`DATA`** của DHT22 về **`GPIO 23`**.
3. Nối chân **`DO`** của LM393 về **`GPIO 34`** (chân `AO` để hở).
4. Cấp nguồn `3,3 V` thử nghiệm và xoay biến trở tinh chỉnh trên bo LM393 khi bản cực khô sao cho đèn báo `DO` vừa tắt; nhỏ vài giọt nước lên bản cực để xác nhận đèn báo sáng và `DO` kéo xuống `0 V` (`LOW`) tức thời.

### Bước 4: Đấu nối Module Relay 5 V và tải 12 V (Quạt + Đèn còi)
1. Đặt jumper chọn mức kích trên Module Relay ở chế độ **kích mức cao (`HIGH`)**.
2. Nối `DC+` vào dải `+5,0 V` (lấy từ LM2596S, không lấy qua chân `3V3` ESP32), `DC-` vào `GND` chung, và `IN` vào **`GPIO 26`**.
3. Ở khối tiếp điểm lực: nối nhánh `+12 V` từ dây chia DC5521 vào chân **`COM`**; nối cực dương (`+`) của quạt và đèn còi (mắc song song) vào chân **`NO`** (thường hở); chân **`NC` để hở**.
4. Nối cực âm (`-`) của quạt và đèn còi về đường **`Common GND`**.

### Bước 5: Nạp firmware và kiểm tra vận hành
1. **Rút nguồn Adapter 12 V và tháo dây `VIN` của ESP32.**
2. Tạo file `esp32/secrets.h` từ `esp32/secrets.example.h`, điền thông tin Wi-Fi 2,4 GHz và tài khoản MQTT broker.
3. Kết nối ESP32 qua cáp Micro USB, mở Arduino IDE (board **ESP32 Dev Module**, baudrate **115200**) và nạp [`esp32/esp32.ino`](../esp32/esp32.ino).
4. Rút cáp USB, cắm lại dây `VIN`, cấp nguồn Adapter `12 V` và kiểm tra Serial / Dashboard xác nhận telemetry gửi lên mỗi 5 giây và relay đóng cắt đúng theo ngưỡng `45 °C` hoặc khi nhỏ nước vào đầu dò LM393.
