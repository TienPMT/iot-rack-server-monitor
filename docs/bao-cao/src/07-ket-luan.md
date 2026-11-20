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

- Một relay cho cả quạt và còi, đóng khi `fan` hoặc `alarm` là ON, nên không tắt riêng được từng tải. Lệnh `power` chưa có tác dụng: firmware chỉ đọc `fan` và `alarm`, luật 4 vẫn tạo lệnh nhưng không có cơ cấu chấp hành, và API điều khiển tay không nhận `power`.
- Firmware gọi `setInsecure()`, nên kết nối có mã hóa nhưng không xác thực broker.
- Dashboard nối thẳng broker qua WSS, thông tin kết nối nằm trong mã trình duyệt và dữ liệu realtime không đi qua kiểm soát JWT. Ban đầu broker ở chế độ blacklist nên ai lấy được thông tin này có thể publish vào `rack01/control`. Nhóm đã sửa theo nguyên tắc quyền tối thiểu, mỗi thành phần một tài khoản, dashboard chỉ đọc telemetry (Phụ lục G.13). Phần còn lại là ai mở mã trình duyệt vẫn đọc được số liệu realtime.
- Giới hạn đăng nhập nằm trong bộ nhớ nên mất khi backend chạy lại và không dùng chung nhiều tiến trình. JWT hết hạn sau 1 giờ mà không có danh sách thu hồi.
- Một tiến trình, một máy, một thiết bị là một điểm lỗi. Topic `rack01` và `SensorData` không có trường định danh thiết bị nên chưa mở rộng được nhiều tủ.
- Gói miễn phí: EMQX Serverless tối đa 1.000 phiên đồng thời và 1.000 bản tin mỗi giây, hạn mức chi tiêu 0 USD nên vượt thì dịch vụ ngừng. Atlas M0 giới hạn 512 MB, hiện dùng 1,80 MB.
- Ngưỡng dự phòng 45 °C cứng trong firmware, nên nếu admin đổi ngưỡng quạt thì hai nơi lệch nhau cho đến khi nạp lại.
- DHT22 sai số khoảng ±0,5 °C và ±2 đến 5 %RH, giá trị trên 80 °C ngoài dải đo nên backend loại bỏ. Telemetry và ack dùng QoS 0 nên không có gửi lại ở tầng ứng dụng, và độ trễ đo sau khi nối lại còn gồm thời gian offline vì lệnh retained.

## Hướng phát triển

- Dùng relay hai kênh để điều khiển quạt và còi riêng, nối `power` với relay cắt nguồn thật hoặc bỏ lệnh này khỏi hợp đồng MQTT.
- Nạp chứng chỉ CA của broker vào firmware thay `setInsecure()`, và bỏ tài khoản broker khỏi mã trình duyệt bằng cách cho dashboard nhận số đo qua backend hoặc cấp token ngắn hạn mỗi phiên.
- Chuyển bộ đếm đăng nhập sang kho dùng chung như Redis, thêm danh sách thu hồi token khi chạy nhiều tiến trình.
- Thêm trường định danh thiết bị vào `SensorData` và topic dạng `rack/<id>/telemetry` để quản lý nhiều tủ, dùng time-series collection của MongoDB hoặc InfluxDB thay cho `aggregate` thường.
- Gửi cảnh báo qua email hoặc ứng dụng nhắn tin khi quá ngưỡng hoặc thiết bị offline lâu, vì hiện chỉ hiện trạng thái trên dashboard.
- Cho ESP32 nhận ngưỡng từ backend và lưu vào flash, thêm cập nhật firmware qua mạng (OTA), dùng cảm biến chính xác hơn hoặc nhiều cảm biến ở các độ cao khác nhau trong tủ.

## Khả năng thương mại hóa

Sản phẩm phù hợp với tủ rack nhỏ ở nơi không có người trực thường xuyên, như phòng máy doanh nghiệp nhỏ, cửa hàng, trường học và phòng thí nghiệm. Những nơi này chỉ cần biết khi nào tủ nóng lên hoặc có nước rò.

Có hai hướng. Một là bán thiết bị kèm tài khoản trên đám mây dùng chung do nhóm vận hành, khách chỉ cần cắm nguồn và nối Wi-Fi. Hai là bán thiết bị cùng hướng dẫn để khách tự dựng backend, rẻ hơn cho nhóm nhưng cần khách có kiến thức kỹ thuật. Để bán được, nhóm cần giải quyết các hạn chế trên, nhất là chứng chỉ TLS, nhiều thiết bị và thu hồi token. Chi phí hạ tầng chủ yếu là máy EC2, khoảng 10 USD mỗi tháng theo tính toán của nhóm, chia cho số thiết bị đang chạy. Số thiết bị tối thiểu để hòa vốn: [điền sau: tính theo giá bán của Tiến].

<!-- owner: tien -->
### Giá thành và giá bán dự kiến

Chi phí mua lẻ linh kiện bộ nguyên mẫu theo hóa đơn thực tế là 368.079 đồng gồm 348.079 đồng vật tư và 20.000 đồng vận chuyển, hoặc khoảng 493.079 đồng nếu mua lẻ mới cả nguồn và quạt tận dụng theo Phụ lục A. Khi sản xuất lô 100 bộ dùng linh kiện mua sỉ, mạch in PCB hai lớp và vỏ nhựa ABS, giá thành trực tiếp giảm còn **365.000 đồng mỗi bộ** theo Bảng A.3 Phụ lục A.

Nhóm đề xuất giá bán lẻ **790.000 đồng mỗi bộ**, tạo lợi nhuận gộp 425.000 đồng bù chi phí bán hàng và bảo hành. Với gói thuê bao đám mây dùng chung **50.000 đồng mỗi tủ một tháng** trên máy chủ AWS EC2 chi phí 10 USD tương đương 255.000 đồng mỗi tháng, hệ thống chỉ cần tối thiểu **6 thiết bị đang hoạt động trả phí** để hòa vốn vận hành đám mây.
