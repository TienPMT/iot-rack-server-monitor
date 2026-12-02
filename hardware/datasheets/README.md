# Đặc tả kỹ thuật linh kiện chính (Datasheet Summary)

Tổng hợp thông số trích xuất từ datasheet nhà sản xuất cho 5 khối linh kiện cốt lõi trong hệ thống, phục vụ đối chiếu giới hạn hoạt động an toàn và lý do lựa chọn.

## 1. Bảng tóm tắt thông số kỹ thuật

| Khối linh kiện | Mã linh kiện chuẩn | Điện áp làm việc | Dải đo / Định mức tải | Giao tiếp trên mạch | Tài liệu tham khảo |
|---|---|---|---|---|---|
| **Vi điều khiển** | Espressif `ESP32-WROOM-32` (NodeMCU 30 chân) | Lõi `3,3 V`; `VIN` `5,0 V` | Dual-core Xtensa LX6 `240 MHz`, `520 KB SRAM`, `4 MB Flash`, Wi-Fi `2,4 GHz`, GPIO `3,3 V` (tối đa `40 mA`/chân) | `GPIO 23`, `GPIO 34`, `GPIO 26` | [ESP32-WROOM-32 Datasheet v3.4](https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32_datasheet_en.pdf) |
| **Cảm biến nhiệt ẩm** | Aosong `DHT22` (`AM2302`) | `3,3 – 5,5 V DC` | Nhiệt độ `-40 .. 80 °C` (±`0,5 °C`); Độ ẩm `0 .. 100 %RH` (±`2 %RH`, tối đa ±`5 %RH`); chu kỳ đọc tối thiểu `2 s` | 1-Wire vào `GPIO 23` | [DHT22 / AM2302 Datasheet](https://www.sparkfun.com/datasheets/Sensors/Temperature/DHT22.pdf) |
| **Cảm biến mưa / rò nước** | Texas Instruments `LM393` (bo so sánh + bản cực niken) | `3,3 – 5,0 V DC` | Ngõ số `DO` mức cao `3,3 V` khi khô, kéo thấp `0 V` khi có nước dẫn điện | `DO` vào `GPIO 34` (`AO` để hở) | [TI LM393 Datasheet](https://www.ti.com/lit/ds/symlink/lm393.pdf) |
| **Module Relay 5 V** | Songle `SRD-05VDC-SL-C` (cách ly quang) | Cuộn hút `5 V DC` (`70 – 75 mA`) | Tiếp điểm chịu tối đa `10 A` ở `250 V AC` hoặc `30 V DC`; kéo quạt `0,25 A` + đèn còi `20 mA` ở `12 V DC` | `IN` vào `GPIO 26` (`HIGH`), `COM – NO` | [Songle SRD-05VDC-SL-C Datasheet](https://www.circuitbasics.com/wp-content/uploads/2015/11/SRD-05VDC-SL-C-Datasheet.pdf) |
| **Mạch hạ áp xung** | Texas Instruments `LM2596S` (bản cố định 5,0 V) | Vào `4,5 – 40 V DC` | Tần số đóng cắt `150 kHz`, ngõ ra cố định `5,0 V DC`, dòng tối đa `3 A`, hiệu suất ~`85 %` | `IN+` 12 V → `OUT+` `5,0 V` | [TI LM2596 Datasheet](https://www.ti.com/lit/ds/symlink/lm2596.pdf) |

## 2. Lý do lựa chọn linh kiện

- **ESP32-WROOM-32 thay cho Arduino UNO / ESP8266:** Phiên kết nối MQTT qua TLS (cổng `8883`) cần đủ RAM và phần cứng tăng tốc mật mã để giữ kết nối ổn định mà vẫn còn nhiều GPIO rảnh cho cảm biến và relay.
- **DHT22 thay cho DHT11:** DHT11 chỉ đo được tới `50 °C` với sai số ±`2 °C`, không đủ chính xác để phân biệt giữa ngưỡng bật quạt mặc định `45 °C` và ngưỡng nguy hiểm `50 °C`. DHT22 đo đến `80 °C` với sai số ±`0,5 °C` và độ phân giải `0,1`.
- **LM393 cấp nguồn `3,3 V` thay vì `5 V`:** Đảm bảo điện áp ngõ ra `DO` ở mức `3,3 V`, tuyệt đối an toàn khi nối trực tiếp vào `GPIO 34` của ESP32 mà không cần mạch chia áp ngoài.
- **Buck LM2596S thay cho ổn áp tuyến tính 7805:** Khi hạ từ `12 V` xuống `5 V` ở dòng đỉnh `350 – 500 mA` (lúc phát Wi-Fi đồng thời hút relay), 7805 tỏa nhiệt lớn `(12 - 5) × I` dễ quá nhiệt và sụt áp gây reset ESP32, còn LM2596S chạy mát hơn và giữ áp ổn định.
- **Relay có cách ly quang (Optocoupler):** Ngăn xung nhiễu cảm ứng ngược từ động cơ quạt 12 V dội về chân `GPIO 26` của vi điều khiển.
