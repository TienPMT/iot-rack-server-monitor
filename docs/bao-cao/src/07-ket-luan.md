# Kết luận và hướng phát triển

## Kết quả đạt được

Nhóm đã dựng hệ thống giám sát và điều khiển tủ rack chạy từ cảm biến đến đám mây và quay về thiết bị, các kết quả dưới đây đối chiếu được với mã nguồn hoặc test.

- ESP32 gửi telemetry mỗi 5 giây qua MQTT trên TLS đến EMQX Cloud, backend Node.js loại bản tin sai và lưu vào MongoDB Atlas.
- Rule engine có bốn luật cấu hình được, hai chế độ auto và manual, mỗi lệnh mang `cmd_id` và được ESP32 xác nhận bằng ack nên đo được độ trễ và số lệnh mất.
- Hệ thống biết thiết bị online hay offline nhờ LWT. Khi mất MQTT quá 30 giây, firmware tự đóng relay nếu quá nhiệt hoặc có nước, nhóm đã thử tay bằng cách rút router và rút nguồn, kết quả đạt.
- Backend có chín endpoint REST, JWT, phân quyền admin và user, chạy trên EC2 sau Caddy với HTTPS, do systemd quản lý. Có 123 test tự động (Bảng 6.1), các lỗi ở Bảng 4.3 và Bảng G.5 đều có test tái hiện.
- Dữ liệu 7 ngày, độ trễ và sai số cảm biến: [điền sau: tóm tắt kết quả đo ở chương 6 khi đã có số].

## Hạn chế còn tồn tại

Mỗi hạn chế dưới đây kiểm tra được trong mã.

- Một relay cho cả quạt và còi nên không tắt riêng được từng tải, và lệnh `power` chưa có tác dụng vì không có cơ cấu chấp hành (Phụ lục G.18).
- Firmware gọi `setInsecure()`, nên kết nối có mã hóa nhưng không xác thực broker.
- Dashboard nối thẳng broker qua WSS nên thông tin kết nối nằm trong mã trình duyệt và dữ liệu realtime không đi qua kiểm soát JWT. Nhóm đã giảm rủi ro bằng tài khoản chỉ đọc telemetry cho dashboard (Phụ lục G.13), phần còn lại là ai mở mã trình duyệt vẫn đọc được số liệu realtime.
- Giới hạn đăng nhập nằm trong bộ nhớ và JWT hết hạn sau 1 giờ mà không có danh sách thu hồi.
- Một tiến trình, một máy, một thiết bị là một điểm lỗi, và dữ liệu chưa có trường định danh thiết bị nên chưa mở rộng được nhiều tủ.
- Gói miễn phí của EMQX Serverless và Atlas M0 có hạn mức, vượt thì dịch vụ ngừng (Phụ lục G.18).
- Ngưỡng dự phòng 45 °C cứng trong firmware nên lệch với ngưỡng quạt khi admin đổi.
- DHT22 có sai số khoảng ±0,5 °C, telemetry và ack dùng QoS 0 nên không gửi lại ở tầng ứng dụng.

## Hướng phát triển

- Dùng relay hai kênh để điều khiển quạt và còi riêng, nối `power` với relay cắt nguồn thật hoặc bỏ lệnh này khỏi hợp đồng MQTT.
- Nạp chứng chỉ CA của broker vào firmware thay `setInsecure()`, và bỏ tài khoản broker khỏi mã trình duyệt bằng cách cho dashboard nhận số đo qua backend hoặc cấp token ngắn hạn mỗi phiên.
- Chuyển bộ đếm đăng nhập sang kho dùng chung như Redis, thêm danh sách thu hồi token khi chạy nhiều tiến trình.
- Thêm trường định danh thiết bị vào `SensorData` và topic dạng `rack/<id>/telemetry` để quản lý nhiều tủ, dùng time-series collection của MongoDB hoặc InfluxDB thay cho `aggregate` thường.
- Gửi cảnh báo qua email hoặc ứng dụng nhắn tin khi quá ngưỡng hoặc thiết bị offline lâu, vì hiện chỉ hiện trạng thái trên dashboard.
- Cho ESP32 nhận ngưỡng từ backend và lưu vào flash, thêm cập nhật firmware qua mạng (OTA), dùng cảm biến chính xác hơn hoặc nhiều cảm biến ở các độ cao khác nhau trong tủ.

## Khả năng thương mại hóa

Sản phẩm phù hợp với tủ rack nhỏ ở nơi không có người trực thường xuyên, như phòng máy doanh nghiệp nhỏ, cửa hàng, trường học và phòng thí nghiệm. Những nơi này chỉ cần biết khi nào tủ nóng lên hoặc có nước rò.

Có hai hướng: bán thiết bị kèm tài khoản đám mây dùng chung do nhóm vận hành, hoặc bán thiết bị cùng hướng dẫn để khách tự dựng backend. Để bán được, nhóm cần giải quyết các hạn chế trên, nhất là chứng chỉ TLS, nhiều thiết bị và thu hồi token. Chi phí hạ tầng chủ yếu là máy EC2, khoảng 10 USD mỗi tháng theo tính toán của nhóm, chia cho số thiết bị đang chạy. Số thiết bị tối thiểu để hòa vốn: [điền sau: tính theo giá bán của Tiến].

<!-- owner: tien -->
### Giá thành và giá bán dự kiến

Chi phí mua lẻ linh kiện bộ nguyên mẫu theo hóa đơn thực tế là 368.079 đồng gồm 348.079 đồng vật tư và 20.000 đồng vận chuyển, hoặc khoảng 493.079 đồng nếu mua lẻ mới cả nguồn và quạt tận dụng theo Phụ lục A. Khi sản xuất lô 100 bộ dùng linh kiện mua sỉ, mạch in PCB hai lớp và vỏ nhựa ABS, giá thành trực tiếp giảm còn **365.000 đồng mỗi bộ** theo Bảng A.3 Phụ lục A.

Nhóm đề xuất giá bán lẻ **790.000 đồng mỗi bộ**, tạo lợi nhuận gộp 425.000 đồng bù chi phí bán hàng và bảo hành. Với gói thuê bao đám mây dùng chung **50.000 đồng mỗi tủ một tháng** trên máy chủ AWS EC2 chi phí 10 USD tương đương 255.000 đồng mỗi tháng, hệ thống chỉ cần tối thiểu **6 thiết bị đang hoạt động trả phí** để hòa vốn vận hành đám mây.
