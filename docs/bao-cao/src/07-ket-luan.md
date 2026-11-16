# Kết luận và hướng phát triển

## Kết quả đạt được

Nhóm đã dựng một hệ thống giám sát và điều khiển cho tủ rack, chạy từ cảm biến đến đám mây và quay về thiết bị. Các kết quả dưới đây đều đối chiếu được với mã nguồn hoặc test.

- ESP32 đọc DHT22 và cảm biến nước, gửi telemetry mỗi 5 giây qua MQTT trên TLS đến EMQX Cloud. Backend Node.js loại bản tin sai kiểu hoặc ngoài dải rồi lưu vào MongoDB Atlas.
- Rule engine có bốn luật cấu hình được, hai chế độ auto và manual. Mỗi lệnh mang `cmd_id` và được ESP32 xác nhận bằng ack, nên nhóm đo được độ trễ và số lệnh mất.
- Hệ thống biết thiết bị online hay offline nhờ LWT. Khi mất MQTT quá 30 giây, firmware tự đóng relay nếu quá nhiệt hoặc có nước, và nhóm đã thử tay bằng cách rút router và rút nguồn, kết quả đạt.
- Backend có chín endpoint REST, đăng nhập bằng JWT, phân quyền admin và user, giới hạn đăng nhập sai. Hệ thống chạy trên một máy EC2 sau Caddy với HTTPS, do systemd quản lý.
- Có 123 test tự động (Bảng 6.1). Nhóm viết test tái hiện lỗi trước rồi mới sửa các lỗi ở Bảng 4.3 và Bảng G.5.
- Dữ liệu 7 ngày, độ trễ và sai số cảm biến: [điền sau: tóm tắt kết quả đo ở chương 6 khi đã có số].

## Hạn chế còn tồn tại

Mỗi hạn chế dưới đây đều kiểm tra được trong mã.

- Một relay cho cả quạt và còi. Relay đóng khi `fan` hoặc `alarm` là ON, nên không tắt riêng được từng tải.
- Lệnh `power` chưa có tác dụng. Firmware chỉ đọc `fan` và `alarm`, nên luật 4 vẫn tạo lệnh nhưng không có cơ cấu chấp hành. API điều khiển tay cố ý không nhận `power`.
- Firmware không kiểm tra chứng chỉ của broker. Mã gọi `setInsecure()`, nên kết nối có mã hóa nhưng không xác thực broker.
- Dashboard nối thẳng broker qua WSS. Thông tin kết nối nằm trong mã chạy trên trình duyệt nên ai mở công cụ nhà phát triển cũng thấy, và dữ liệu realtime không đi qua kiểm soát JWT của backend. Ban đầu broker ở chế độ blacklist, tức là mọi thao tác không bị cấm rõ ràng đều được phép, nên ai lấy được thông tin này có thể publish vào `rack01/control`. Nhóm đã sửa theo nguyên tắc quyền tối thiểu: mỗi thành phần có một tài khoản riêng, dashboard chỉ đọc telemetry, ESP32 chỉ gửi telemetry, ack, status và nhận lệnh, backend làm chiều ngược lại. Một luật cấm mọi topic cho tất cả tài khoản được xét sau cùng, nên broker hoạt động như chế độ whitelist (Hình G.5). Phần còn lại là ai mở mã trình duyệt vẫn đọc được số liệu realtime.
- Giới hạn đăng nhập nằm trong bộ nhớ và không thu hồi được token. Backend chạy lại thì bộ đếm mất, chạy nhiều tiến trình thì không dùng chung, và JWT hết hạn sau 1 giờ mà không có danh sách thu hồi.
- Một tiến trình, một máy, một thiết bị. Backend, rule engine và API chạy chung trên một máy EC2 nên đó là một điểm lỗi. Topic dùng tên `rack01` và `SensorData` không có trường định danh thiết bị, nên chưa mở rộng được nhiều tủ.
- Gói miễn phí. EMQX Serverless cho tối đa 1.000 phiên kết nối đồng thời và 1.000 bản tin mỗi giây, hạn mức chi tiêu 0 USD nên vượt phần miễn phí thì dịch vụ ngừng. Atlas M0 giới hạn 512 MB, hiện mới dùng 1,80 MB.
- Ngưỡng dự phòng cứng trong firmware. Luật dự phòng dùng 45 °C, nên nếu admin đổi ngưỡng quạt trên server, hai nơi lệch nhau cho đến khi nạp lại firmware.
- Độ chính xác của DHT22. Sai số theo hãng khoảng ±0,5 °C với nhiệt độ và ±2 đến 5 %RH với độ ẩm. Giá trị trên 80 °C nằm ngoài dải đo nên backend loại bỏ.
- Telemetry và ack dùng QoS 0, nên bản tin có thể mất và không có cơ chế gửi lại ở tầng ứng dụng. Độ trễ đo sau khi nối lại còn gồm cả thời gian thiết bị offline vì lệnh retained.

## Hướng phát triển

Các hướng dưới đây xếp theo mức ưu tiên của nhóm.

- Dùng relay hai kênh để điều khiển quạt và còi riêng, rồi nối `power` với một relay cắt nguồn thật, hoặc bỏ lệnh này khỏi hợp đồng MQTT.
- Nạp chứng chỉ CA của broker vào firmware để thay `setInsecure()`. Đồng thời bỏ tài khoản broker khỏi mã trình duyệt bằng cách cho dashboard nhận số đo qua backend, hoặc cấp token ngắn hạn cho mỗi phiên.
- Chuyển bộ đếm đăng nhập sang kho dùng chung như Redis và thêm danh sách thu hồi token, cần thiết khi chạy nhiều tiến trình.
- Thêm trường định danh thiết bị vào `SensorData` và topic dạng `rack/<id>/telemetry` để quản lý nhiều tủ. Dùng time-series collection của MongoDB hoặc InfluxDB thay cho `aggregate` thường.
- Gửi cảnh báo qua email hoặc ứng dụng nhắn tin khi nhiệt độ vượt ngưỡng hoặc thiết bị offline quá lâu. Hiện hệ thống chỉ hiện trạng thái trên dashboard.
- Cho ESP32 nhận ngưỡng từ backend rồi lưu vào bộ nhớ flash. Thêm cập nhật firmware qua mạng (OTA). Dùng cảm biến nhiệt độ chính xác hơn hoặc nhiều cảm biến ở các độ cao khác nhau trong tủ.

## Khả năng thương mại hóa

Sản phẩm phù hợp với tủ rack nhỏ ở nơi không có người trực thường xuyên, ví dụ phòng máy của doanh nghiệp nhỏ, cửa hàng, trường học và phòng thí nghiệm. Những nơi này không có hệ thống giám sát chuyên dụng và chỉ cần biết khi nào tủ nóng lên hoặc có nước rò.

Có hai hướng triển khai. Hướng thứ nhất là bán thiết bị kèm tài khoản trên một dịch vụ đám mây dùng chung do nhóm vận hành, khách chỉ cần cắm nguồn và nối Wi-Fi. Hướng thứ hai là bán thiết bị cùng hướng dẫn để khách tự dựng backend, rẻ hơn cho nhóm nhưng cần khách có kiến thức kỹ thuật. Để bán được, nhóm cần giải quyết các hạn chế ở mục trên, nhất là chứng chỉ TLS, hỗ trợ nhiều thiết bị và thu hồi token. Chi phí hạ tầng hiện chủ yếu là máy EC2, khoảng 10 USD mỗi tháng theo tính toán của nhóm, và phải chia cho số thiết bị đang chạy. Số thiết bị tối thiểu để hòa vốn: [điền sau: tính theo giá bán của Tiến].

<!-- owner: tien -->
### Giá thành và giá bán dự kiến

[Tiến viết: giá thành khi làm 100 bộ, giá bán dự kiến.]
