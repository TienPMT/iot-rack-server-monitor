# Bảng gán chân GPIO và phân phối tín hiệu (`esp32/esp32.ino`)

Tất cả chân điều khiển và đọc cảm biến dưới đây khớp 100% với khai báo `#define` trong [`esp32/esp32.ino`](../esp32/esp32.ino) và sơ đồ [`schematic/so-do-nguyen-ly.png`](schematic/so-do-nguyen-ly.png).

## 1. Bảng ánh xạ GPIO trên ESP32 NodeMCU (30 chân)

| Hằng số firmware | Chân ESP32 | Hướng tín hiệu | Module kết nối | Chân module | Mức logic & chú thích |
|---|---|---|---|---|---|
| `PIN_DHT` | **`GPIO 23`** | In/Out (1-Wire) | Cảm biến nhiệt ẩm DHT22 (AM2302) | `DATA` | Chu kỳ đọc `5.000 ms`, tích hợp điện trở kéo lên trên module |
| `PIN_WATER` | **`GPIO 34`** | **Input-only** | Bo so sánh cảm biến mưa/nước LM393 | `DO` | Khô: `HIGH` (`3,3 V`); Có nước: **`LOW` (`0 V`)** → `water_leak = true` |
| `PIN_RELAY` | **`GPIO 26`** | Output | Module Relay 1 kênh 5 V (Opto) | `IN` | Kích mức cao (**`RELAY_ON = HIGH`**, `RELAY_OFF = LOW`), khởi động tắt mặc định |

## 2. Phân phối nguồn và tiếp điểm lực

| Khối linh kiện | Chân module | Nối tới | Điện áp & vai trò |
|---|---|---|---|
| **Adapter JSY-1230** | `DC+` / `DC-` | Dây chia DC5521 (1 ra 3) | Nguồn chính `12 V DC – 3 A` cho nhánh tải và nhánh hạ áp |
| **Mạch hạ áp LM2596S** | `IN+`, `IN-` / `OUT+`, `OUT-` | Nhánh 2 (`12 V`) / Dải `+5,0 V`, `GND` | Hạ áp xung cố định `5,0 V DC – 3 A` |
| **ESP32 NodeMCU** | `VIN`, `GND` / `3V3` | Dải `+5,0 V`, `GND` / Dải `+3,3 V` | Nhận `5,0 V` vào ổn áp nội; xuất `3,3 V` nuôi 2 cảm biến |
| **DHT22 & LM393** | `VCC`, `GND` | Dải `+3,3 V`, `GND` | Đồng mức logic `3,3 V` với GPIO; chân `AO` của LM393 để hở |
| **Module Relay 5 V** | `DC+`, `DC-` | Dải `+5,0 V` (LM2596S), `GND` | Nuôi cuộn hút riêng tránh sụt áp ESP32 khi đóng cắt |
| **Tiếp điểm lực Relay** | `COM`, `NO` | Nhánh 1 (`+12 V`), Cực `+` tải 12 V | Đóng cắt song song quạt + đèn còi; chân **`NC` để hở** |
| **Tải 12 V (song song)** | Cực `+` / `-` | `NO` (`+12 V`) / `Common GND` | Quạt `HA8025M12S-Z` (0,25 A) + Đèn còi `AD16-22SM` (20 mA) |

## 3. Lý do chọn chân và lưu ý đấu nối

- **`GPIO 34` cho `LM393 DO`:** Các chân `GPIO 34–39` trên ESP32 chỉ hỗ trợ ngõ vào (`input-only`) và không có điện trở kéo lên nội, rất phù hợp để đọc tín hiệu số từ bộ so sánh LM393 và để dành các chân có ngõ ra cho khối điều khiển.
- **`COM – NO` thay cho `COM – NC`:** Dùng tiếp điểm thường hở (`NO`) đảm bảo khi mất điện điều khiển hoặc ESP32 vừa khởi động (`RELAY_OFF = LOW`), quạt và còi luôn ở trạng thái tắt an toàn.
- **Cách ly nguồn khi nạp code:** Luôn tháo jack Adapter `12 V` và rút dây `VIN` trước khi cắm cáp USB nạp chương trình cho ESP32.
