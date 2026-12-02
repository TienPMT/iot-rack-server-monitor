# Tài liệu phần cứng — Giám sát và điều khiển Tủ Rack Server

Thư mục này lưu trữ toàn bộ sơ đồ nguyên lý, bảng gán chân, thông số linh kiện, bảng vật tư (BOM), ảnh lắp ráp thực tế và tài liệu đo kiểm phần cứng cho nút cảm biến tủ rack (`rack01`).

## 1. Kiến trúc nguồn 3 miền áp (Common GND)

Hệ thống vận hành từ một **Adapter nguồn JSY-1230 12 V DC – 3 A** thông qua dây chia nguồn DC5521 (1 ra 3) và phân phối thành ba miền điện áp dùng chung Mass (`Common GND`):

1. **Miền +12 V DC (Tải chấp hành):** Cấp trực tiếp từ nhánh 1 dây chia DC5521 qua tiếp điểm thường hở (**COM – NO**) của module relay tới hai tải mắc song song: quạt tản nhiệt `HA8025M12S-Z` (12 V – 0,25 A) và đèn còi báo động `AD16-22SM` (12 V – 20 mA).
2. **Miền +5,0 V DC (Vi điều khiển & Cuộn hút Relay):** Nhánh 2 từ dây chia DC5521 đi qua mạch hạ áp xung Buck **LM2596S** (ngõ ra cố định `5,0 V DC – 3 A`) để nuôi chân `VIN` của **ESP32 NodeMCU** và chân `DC+` của **Module Relay 1 kênh 5 V (cách ly quang)**.
3. **Miền +3,3 V DC (Logic & Cảm biến):** Lấy từ chân `3V3` trên bo ESP32 để cấp nguồn cho **cảm biến nhiệt ẩm DHT22** và **bo so sánh cảm biến mưa/rò nước LM393**, giúp ngõ ra tín hiệu đồng mức logic `3,3 V` an toàn cho chân GPIO của ESP32.

> **Lưu ý an toàn nguồn:** Phải rút nguồn **Adapter 12 V** và dây **`VIN` (+5,0 V)** ra khỏi ESP32 trước khi cắm cáp Micro USB vào máy tính để nạp firmware hoặc đọc Serial, tránh xung đột hai nguồn `5 V`.

## 2. Cấu trúc thư mục `hardware/`

| Đường dẫn | Nội dung |
|---|---|
| [`pinout.md`](pinout.md) | Bảng gán chân GPIO khớp với [`esp32/esp32.ino`](../esp32/esp32.ino) |
| [`schematic/so-do-nguyen-ly.png`](schematic/so-do-nguyen-ly.png) | Sơ đồ nguyên lý đấu nối hoàn chỉnh 12 V / 5,0 V / 3,3 V |
| [`../docs/huong-dan-phan-cung.md`](../docs/huong-dan-phan-cung.md) | Hướng dẫn lắp ráp từng bước trên Breadboard MB-102 và kiểm tra an toàn |
| [`datasheets/README.md`](datasheets/README.md) | Tóm tắt thông số kỹ thuật từ datasheet 5 khối linh kiện chính |
| [`BOM.csv`](BOM.csv) & [`bom-and-cost.md`](bom-and-cost.md) | Danh mục linh kiện mua mới, vật tư tận dụng và dự toán lô 100 bộ |
| [`power-measurement.md`](power-measurement.md) | Quy trình đo điện áp, dòng tiêu thụ và công suất thực tế |
| [`enclosure-checklist.md`](enclosure-checklist.md) | Checklist đóng hộp, tách đầu dò nước và dán nhãn an toàn |
| [`troubleshooting.md`](troubleshooting.md) | Nhật ký lỗi phần cứng đã gặp, cơ chế treo DHT22 và lưu ý demo |
| `images/` | Ảnh lắp ráp (`assembly/`), linh kiện (`components/`), hóa đơn đã che (`invoices/`), khảo sát (`survey/`) |
