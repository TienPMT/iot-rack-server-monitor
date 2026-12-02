# Bảng vật tư (BOM), giá thành sản xuất 100 bộ và điểm hòa vốn

## 1. Chi phí nguyên mẫu thực tế (Prototype)

Chi tiết từng linh kiện mua mới được lưu tại [`BOM.csv`](BOM.csv) và ảnh hóa đơn đã che thông tin cá nhân trong [`images/invoices/`](images/invoices/).

- **Tổng thực chi có hóa đơn (Thế Giới IC đơn `635574`, `636463` + Shopee):** **`368.079 đồng`** (gồm `348.079 đồng` vật tư và `20.000 đồng` phí vận chuyển).
- **Vật tư phụ tận dụng sẵn có (quy đổi giá tham khảo `125.000 đồng`):**

| STT | Tên vật tư tận dụng | SL | Nguồn gốc | Thực chi (VNĐ) | Giá tham khảo (VNĐ) |
|---|---|---|---|---|---|
| 1 | Bộ nguồn Adapter `JSY-1230` 220V AC → 12V DC 3A | 1 | Tận dụng từ thiết bị mạng cũ | 0 | 65.000 |
| 2 | Quạt tản nhiệt `HA8025M12S-Z` 12V DC 0,25A | 1 | Tận dụng từ thùng máy tính | 0 | 35.000 |
| 3 | Củ sạc 5V và cáp Micro USB | 1 | Dùng khi chạy thu dữ liệu 7 ngày | 0 | 25.000 |
| 4 | Vỏ hộp carton cứng gia cố | 1 | Tận dụng sẵn có | 0 | 0 |
| **Tổng** | — | — | — | **0** | **125.000** |

- **Tổng giá trị phần cứng nếu mua mới toàn bộ:** `368.079 + 125.000 =` **`493.079 đồng`** (đạt yêu cầu khung chi phí `300.000 – 1.000.000 đồng` của đề bài).

## 2. Dự toán giá thành sản xuất lô 100 bộ

Khi chuyển từ mạch cắm breadboard sang bo mạch in PCB hai lớp và vỏ nhựa ABS công nghiệp ở quy mô lô 100 bộ:

| STT | Hạng mục cấu thành | Quy cách ở phiên bản sản xuất lô 100 bộ | Chi phí mỗi bộ (VNĐ) |
|---|---|---|---|
| 1 | Vi điều khiển trung tâm | Module `ESP32-WROOM-32` hàn trực tiếp và linh kiện thụ động | 85.000 |
| 2 | Cụm cảm biến đo lường | Cảm biến nhiệt ẩm `DHT22` và đầu dò nước cáp dài `2 m` | 42.000 |
| 3 | Khối đóng cắt và cách ly | Rơ-le `5 V 10 A`, cách ly quang, diode dập xung và domino lực | 18.000 |
| 4 | Khối nguồn và chia áp | Mạch nguồn xung Buck `5 V` tích hợp kèm Adapter `12 V 2 A` | 65.000 |
| 5 | Cơ cấu chấp hành đi kèm | Quạt làm mát tủ rack `12 V DC` và đèn còi đỏ `AD16-22SM 12 V` | 60.000 |
| 6 | Bo mạch in và vỏ cơ khí | Gia công PCB 2 lớp phủ cách điện và vỏ nhựa ABS có tai bắt | 55.000 |
| 7 | Lắp ráp, hiệu chuẩn, bảo hành | Nhân công hàn lắp, nạp mã, hiệu chuẩn và dự phòng bảo hành 10% | 40.000 |
| **Tổng** | **Giá thành sản xuất trực tiếp** | **Trọn bộ phần cứng hoàn chỉnh xuất xưởng** | **365.000** |

## 3. Giá bán dự kiến và điểm hòa vốn đám mây

- **Giá bán lẻ thiết bị đề xuất:** **`790.000 đồng/bộ`** → lợi nhuận gộp **`425.000 đồng/bộ`** để bù chi phí bán hàng và bảo hành.
- **Gói thuê bao đám mây dùng chung (tùy chọn):** **`50.000 đồng/tủ/tháng`** (khách hàng không dùng cloud tập trung vẫn có thể tự dựng backend từ mã nguồn).
- **Điểm hòa vốn hạ tầng đám mây:** Chi phí máy chủ AWS EC2 (`t3.micro`) khoảng **`10 USD/tháng`** (tương đương ~`255.000 đồng/tháng`), trong khi EMQX Serverless và MongoDB Atlas M0 đang nằm trong hạn mức miễn phí. Như vậy, chỉ cần tối thiểu **`6 thiết bị`** hoạt động trả phí (`6 × 50.000 = 300.000 đồng/tháng`) là đủ bù toàn bộ chi phí vận hành máy chủ.
