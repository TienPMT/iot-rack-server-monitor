# Checklist đóng hộp, bố trí dây và dán nhãn an toàn

Checklist này dùng để hoàn thiện phần cơ khí, thẩm mỹ và an toàn điện cho nguyên mẫu phần cứng trước buổi bảo vệ và chụp ảnh bổ sung Phụ lục B.

## 1. Bố trí hộp bảo vệ và đi dây

- [ ] Cố định chắc chắn Breadboard `MB-102`, module hạ áp `LM2596S` và Module Relay `5 V` bên trong hộp bảo vệ.
- [ ] Chừa khe hoặc lỗ thoát nhiệt gần vị trí mạch hạ áp `LM2596S` và không che kín đầu đo nhiệt ẩm `DHT22`.
- [ ] Bó gọn các dải dây bẹ tín hiệu (`3,3 V / DATA / DO / IN`) bằng dây rút hoặc băng keo cách điện, tách riêng với nhánh dây tải lực `12 V`.
- [ ] Đưa bản cực cảm biến rò nước `LM393` ra ngoài vỏ hộp, đặt tách xa breadboard và bo ESP32 để tránh nước bắn vào phần mạch điện tử khi kiểm thử.
- [ ] Kiểm tra lại tiếp điểm `COM – NO` siết chặt trên domino, chân `NC` để hở hoàn toàn.

## 2. Danh sách nhãn dán nhận diện trên mạch

Dán nhãn rõ ràng cho từng đường nguồn, chân cảm biến và khối chấp hành để dễ kiểm tra và thuyết minh:

1. `NGUỒN VÀO 12V DC`
2. `HẠ ÁP LM2596S - 5.0V DC`
3. `NGUỒN LOGIC ESP32 +3.3V`
4. `CẢM BIẾN DHT22 (GPIO 23)`
5. `CẢM BIẾN RÒ NƯỚC LM393 (GPIO 34)`
6. `RELAY 5V (GPIO 26 - COM/NO)`
7. `TẢI 12V: QUẠT + ĐÈN CÒI`

## 3. Ảnh hoàn thiện cần bổ sung

- [ ] Chụp ảnh tổng thể hộp mạch sau khi bó dây, tách đầu dò nước và dán đầy đủ 7 nhãn trên.
- [ ] Chụp cận cảnh vị trí đặt đầu dò nước và tem nhãn thông số nguồn/tải.
