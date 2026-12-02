# Quy trình đo công suất và bảng số liệu tiêu thụ điện

Tài liệu này mô tả phương pháp đo điện áp và dòng tiêu thụ thực tế trên cấu hình nguồn chính thức (**Adapter 12 V DC + mạch hạ áp Buck LM2596S 5,0 V**) để tính công suất và điện năng hàng tháng cho Bảng 6.5 trong báo cáo.

## 1. Quy trình đo an toàn bằng đồng hồ vạn năng (VOM)

> **Cảnh báo an toàn:** Rút nguồn Adapter `12 V` khỏi ổ cắm trước khi tháo/lắp dây hoặc chuyển lỗ cắm que đo trên đồng hồ.

1. **Đo điện áp một chiều (mắc song song — thang DCV `20 V`, que đỏ tại `VΩmA`, que đen tại `COM`):**
   - Đo điện áp vào nhánh `12 V` và điện áp ngõ ra `+5,0 V` tại `OUT+` / `OUT-` của mạch hạ áp **LM2596S** ở cả hai trạng thái: Relay TẮT và Relay BẬT.
   - Kiểm tra độ sụt áp trên đường `5,0 V` khi quạt và đèn còi `12 V` cùng khởi động.
2. **Đo dòng tiêu thụ tổng (mắc nối tiếp — thang DCA `10 A`, chuyển que đỏ sang lỗ `10 A`):**
   - Tháo dây dương `+12 V` từ Adapter trước khi vào dây chia DC5521, mắc nối tiếp đồng hồ theo chiều: `Cực +12 V Adapter` → `Que đỏ (10 A)` → `Đồng hồ` → `Que đen (COM)` → `Đầu vào +12 V dây chia`.
   - Không dùng lỗ `mA` khi đo tổng có tải quạt `12 V` để tránh quá dòng làm đứt cầu chì đồng hồ.
   - Sau khi đo xong, rút điện và trả ngay que đỏ về lỗ `VΩmA`.

## 2. Công thức tính toán

- Công suất tức thời: `P = U_vào × I_tổng` (đơn vị `W`).
- Điện năng tiêu thụ giả định chạy liên tục `24 giờ/ngày × 30 ngày` ở trạng thái giám sát chờ: `A = P × 24 × 30 / 1000` (đơn vị `kWh/tháng`).

## 3. Bảng số liệu đo thực tế (để trống chờ đo trên mạch thật)

| Chế độ vận hành | Áp nguồn vào `12 V` (V) | Áp ra `LM2596S` (V) | Dòng tổng (A) | Công suất `P` (W) | Điện năng 30 ngày (kWh) |
|---|---|---|---|---|---|
| **Giám sát chờ (Relay TẮT)** | `[chờ đo thực tế]` | `[chờ đo thực tế]` | `[chờ đo thực tế]` | `[chờ đo thực tế]` | `[chờ đo thực tế]` |
| **Cảnh báo (Relay BẬT tải 12 V)** | `[chờ đo thực tế]` | `[chờ đo thực tế]` | `[chờ đo thực tế]` | `[chờ đo thực tế]` | Không chạy cả tháng |

## 4. Ảnh minh chứng cần bổ sung vào `hardware/images/power/`

- [ ] Ảnh 1: Đồng hồ vạn năng đo điện áp ngõ ra `~5,0 V DC` trên `LM2596S` (và nguồn `12 V`).
- [ ] Ảnh 2: Đồng hồ vạn năng mắc nối tiếp thang `10 A` đo dòng tiêu thụ tổng.
- [ ] Ảnh 3: Toàn cảnh mạch đấu đo thực tế ở hai trạng thái Relay TẮT / BẬT.
