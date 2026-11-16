# Hiệu chuẩn cảm biến (dùng cho chương 4 báo cáo)

Barem tiêu chí 3 (Phần cứng và firmware, 20 điểm) yêu cầu "có hiệu chuẩn cảm biến", và đề yêu cầu "ghi lại hệ số hiệu chuẩn". DHT22 có sai số xuất xưởng khoảng ±0,5 °C và ±2–5 %RH, mỗi con lệch một kiểu, nên cần đo so với thiết bị chuẩn rồi bù vào firmware.

## Firmware làm gì (`esp32/esp32.ino`)

- `TEMP_OFFSET_C`, `HUM_OFFSET_PCT` (mặc định `0.0`): giá trị gửi đi = giá trị thô + offset, làm tròn 0,1. Độ ẩm sau khi bù bị kẹp trong 0–100 %.
- `isValidReading()`: chỉ loại giá trị không thể có (NaN, độ ẩm ngoài 0–100 %) và coi đó là cảm biến lỗi (in `LOI: DHT22 ...`, không gửi bản tin). Nhiệt độ cao **không** bị loại, để test nung nóng vẫn ghi đủ dữ liệu.
- Khi offset = 0 thì số trong DB chính là số thô, dùng luôn để tính hệ số.

## Cách đo DHT22

1. Nạp firmware với offset = 0. Đặt DHT22 sát cạnh nhiệt ẩm kế điện tử chuẩn, tránh gió, nắng và tay người. Chờ 15 phút cho ổn định.
2. Ghi 10 cặp số, mỗi phút một cặp: số của nhiệt ẩm kế và số DHT22 (Serial Monitor hoặc dashboard cùng thời điểm).
3. Tính độ lệch mỗi lần = chuẩn − DHT22. Lấy trung bình 10 lần, làm tròn 0,1, đó là offset.
4. Điền vào `TEMP_OFFSET_C`, `HUM_OFFSET_PCT`, nạp lại. Đo thêm 3 lần để xác nhận lệch còn ≤ 0,3 °C và ≤ 2 %RH.

**Không có ẩm kế chuẩn (mẹo hũ muối, chỉ cho độ ẩm):** cho muối ăn và vài giọt nước (muối ẩm, không ngập) vào hũ kín, đặt DHT22 trong hũ (không chạm muối), chờ 3–4 giờ. Không khí trong hũ giữ khoảng **75 %RH** ở nhiệt độ phòng. `HUM_OFFSET_PCT = 75 − số DHT22 đọc được`.

| Lần | Giờ | Nhiệt chuẩn (°C) | DHT22 (°C) | Lệch (°C) | Ẩm chuẩn (%) | DHT22 (%) | Lệch (%) |
|---|---|---|---|---|---|---|---|
| 1 | | | | | | | |
| ... | | | | | | | |
| 10 | | | | | | | |
| **TB** | | | | **offset** | | | **offset** |

Thiết bị chuẩn dùng: ................ (tên, sai số theo hãng). Ngày đo: .......... Người đo: ..........

## Cảm biến mưa (chân DO, GPIO34)

Module chỉ báo có/không nước, nên hiệu chuẩn là chỉnh ngưỡng bằng biến trở xanh trên module:

1. Tấm cảm biến khô: vặn biến trở tới khi đèn DO trên module tắt (firmware in `water_leak: false`).
2. Nhỏ 2–3 giọt nước lên tấm: đèn phải sáng, `water_leak: true` trong lần gửi kế tiếp (≤ 5 s).
3. Lau khô: phải về `false`. Lặp lại 5 lần, ghi số lần đúng/sai và chụp ảnh vị trí biến trở.

## Ghi chú dữ liệu cũ trong `data/`

Ngày **14/10** và **25/10/2026** có thử nghiệm gia nhiệt có chủ đích: nhiệt độ tăng đều tới khoảng 88 °C, độ ẩm giảm theo. Đây là số đo thật, nhưng phần **trên 80 °C vượt dải đo của DHT22** theo datasheet (−40 đến 80 °C), nên không bảo đảm chính xác. Khi đưa vào báo cáo, ghi rõ hai đợt này là test. Demo chỉ cần nung tới 55–60 °C là đủ thấy quạt bật (45 °C) và luật nguy hiểm (50 °C).
