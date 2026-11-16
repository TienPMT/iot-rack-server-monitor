# Kết luận và hướng phát triển

## Kết quả đạt được

Nhóm đã dựng một hệ thống giám sát và điều khiển cho tủ rack, chạy từ cảm biến đến đám mây và quay về thiết bị. Các kết quả dưới đây đều đối chiếu được với mã nguồn hoặc test.

- ESP32 đọc DHT22 và cảm biến nước, gửi telemetry mỗi 5 giây qua MQTT trên TLS đến EMQX Cloud.
- Backend Node.js nhận bản tin, loại bản tin sai kiểu hoặc ngoài dải, rồi lưu vào MongoDB Atlas.
- Rule engine có bốn luật cấu hình được, hai chế độ auto và manual. Mỗi lệnh gửi đi mang `cmd_id` và được ESP32 xác nhận bằng ack, nên nhóm đo được độ trễ và số lệnh mất.
- Hệ thống biết thiết bị online hay offline nhờ LWT và lưu lại từng sự kiện kèm thời gian mất kết nối.
- Firmware có luật dự phòng. Khi mất MQTT quá 30 giây, ESP32 tự đóng relay nếu quá nhiệt hoặc có nước. Nhóm đã thử tay bằng cách rút router và rút nguồn, kết quả đạt.
- Backend có chín endpoint REST, đăng nhập bằng JWT, phân quyền admin và user, giới hạn đăng nhập sai.
- Hệ thống chạy trên một máy EC2 sau Caddy với HTTPS, do systemd quản lý và tự chạy lại sau 5 giây khi lỗi.
- Có 114 test tự động (Bảng 6.1). Nhóm viết test tái hiện lỗi trước rồi mới sửa các lỗi ở Bảng 4.4.
- Dữ liệu 7 ngày, độ trễ và sai số cảm biến: [điền sau: tóm tắt kết quả đo ở chương 6 khi đã có số].

## Hạn chế còn tồn tại

Nhóm liệt kê các hạn chế đã biết, mỗi hạn chế đều kiểm tra được trong mã.

- Một relay cho cả quạt và còi. Relay đóng khi `fan` hoặc `alarm` là ON, nên không tắt riêng được từng tải và không biết tải nào đang chạy.
- Lệnh `power` chưa có tác dụng. Firmware chỉ đọc `fan` và `alarm`. Luật cắt nguồn (luật 4) vẫn tạo lệnh, nhưng không có cơ cấu chấp hành. API điều khiển tay cố ý không nhận `power`.
- Firmware không kiểm tra chứng chỉ của broker. Mã gọi `setInsecure()`, nên kết nối có mã hóa nhưng không xác thực broker, và kẻ đứng giữa mạng có thể giả broker.
- Dashboard nối thẳng broker qua WSS. Thông tin kết nối nằm trong mã chạy trên trình duyệt, nên ai mở công cụ nhà phát triển cũng thấy. Dữ liệu realtime cũng không đi qua kiểm soát JWT của backend. Ban đầu broker ở chế độ blacklist, tức là mọi thao tác không bị cấm rõ ràng đều được phép, nên ai lấy được thông tin này có thể publish vào `rack01/control`. Ngày 16/11/2026 nhóm đã cấm tài khoản dashboard publish vào `rack01/#` và thêm luật cấm mọi topic cho tất cả tài khoản, xét sau cùng (Hình 7.1). Nhờ vậy broker hoạt động như chế độ whitelist: tài khoản dashboard chỉ còn quyền đọc telemetry. Phần còn lại của hạn chế này là ai mở mã trình duyệt vẫn đọc được số liệu realtime.
- Backend và ESP32 dùng chung một tài khoản broker có toàn quyền trên `rack01/#`. Nếu mã nguồn firmware bị lộ, kẻ tấn công có thể giả lệnh điều khiển.
- Giới hạn đăng nhập nằm trong bộ nhớ. Khi backend chạy lại, bộ đếm mất. Nếu chạy nhiều tiến trình, các tiến trình không dùng chung bộ đếm.
- Không thu hồi được token. JWT hết hạn sau 1 giờ và không có danh sách thu hồi.
- Một tiến trình, một máy. Backend, rule engine và API chạy chung một tiến trình trên một máy EC2, nên đó là một điểm lỗi.
- Một thiết bị cố định. Topic dùng tên `rack01`, và `SensorData` không có trường định danh thiết bị, nên chưa mở rộng được nhiều tủ.
- Gói miễn phí. EMQX Cloud và MongoDB Atlas M0 đều dùng gói miễn phí, có giới hạn về dung lượng và hiệu năng. EMQX Serverless cho tối đa 1.000 phiên kết nối đồng thời và 1.000 bản tin mỗi giây, hạn mức chi tiêu 0 USD nên vượt phần miễn phí thì dịch vụ ngừng. Atlas M0 giới hạn dung lượng ở mức 512 MB, hiện mới dùng 1,80 MB.
- Ngưỡng dự phòng cứng trong firmware. Luật dự phòng dùng 45 °C. Nếu admin đổi ngưỡng quạt trên server, hai nơi lệch nhau cho đến khi nạp lại firmware.
- Độ chính xác của DHT22. Sai số theo hãng khoảng ±0,5 °C với nhiệt độ và ±2 đến 5 %RH với độ ẩm. Giá trị trên 80 °C nằm ngoài dải đo nên backend loại bỏ.
- Telemetry và ack dùng QoS 0. Bản tin có thể mất, và nhóm không có cơ chế gửi lại ở tầng ứng dụng.
- Đo độ trễ chịu ảnh hưởng của lệnh retained. Sau khi nối lại, độ trễ gồm cả thời gian thiết bị offline.

Hình 7.1 là cấu hình phân quyền trên broker sau khi sửa, tên tài khoản đã được thay bằng vai trò. Trên gói Serverless, giao diện vẫn ghi chế độ blacklist vì gói này không có nút chuyển chế độ. Theo tài liệu của EMQX, luật cấm `#` ở mục All Users là cách tạo hành vi whitelist cho gói Serverless.

![Hình 7.1: Phân quyền tài khoản trên EMQX Cloud sau khi chuyển sang hành vi whitelist](emqx-acl.png)

## Hướng phát triển

Các hướng dưới đây xếp theo mức ưu tiên của nhóm.

- Dùng hai relay hoặc relay hai kênh để điều khiển quạt và còi riêng. Khi đó nối `power` với một relay cắt nguồn thật, hoặc bỏ lệnh này khỏi hợp đồng MQTT.
- Nạp chứng chỉ CA của broker vào firmware để thay `setInsecure()`. Đồng thời bỏ tài khoản broker khỏi mã trình duyệt bằng cách cho dashboard nhận số đo qua backend, hoặc cấp token ngắn hạn cho mỗi phiên đăng nhập.
- Tách backend ra một tài khoản broker riêng và cấp quyền tối thiểu: ESP32 chỉ publish telemetry, ack, status và subscribe control. Backend làm chiều ngược lại.
- Chuyển bộ đếm đăng nhập sang kho dùng chung như Redis, và thêm danh sách thu hồi token. Hai việc này cần thiết khi chạy nhiều tiến trình.
- Thêm trường định danh thiết bị vào `SensorData` và topic dạng `rack/<id>/telemetry` để quản lý nhiều tủ.
- Dùng time-series collection của MongoDB hoặc một cơ sở dữ liệu chuỗi thời gian như InfluxDB. Gom điểm hiện đang làm bằng `aggregate` thường.
- Gửi cảnh báo qua email hoặc ứng dụng nhắn tin khi nhiệt độ vượt ngưỡng hoặc khi thiết bị offline quá lâu. Hiện hệ thống chỉ hiện trạng thái trên dashboard.
- Cho ESP32 nhận ngưỡng từ backend rồi lưu vào bộ nhớ flash, để luật dự phòng khớp cấu hình trên server.
- Dùng cảm biến nhiệt độ chính xác hơn, hoặc dùng nhiều cảm biến ở các độ cao khác nhau trong tủ.
- Thêm cơ chế cập nhật firmware qua mạng (OTA) để không phải tháo mạch khi nạp lại.

## Khả năng thương mại hóa

Sản phẩm phù hợp với tủ rack nhỏ ở nơi không có người trực thường xuyên. Ví dụ là phòng máy của doanh nghiệp nhỏ, cửa hàng, trường học và phòng thí nghiệm. Những nơi này không có hệ thống giám sát phòng máy chuyên dụng. Họ chỉ cần biết khi nào tủ nóng lên hoặc có nước rò.

Mô hình triển khai có hai hướng. Hướng thứ nhất là bán thiết bị kèm tài khoản trên một dịch vụ đám mây dùng chung do nhóm vận hành. Khách chỉ cần cắm nguồn và nối Wi-Fi. Hướng thứ hai là bán thiết bị cùng hướng dẫn để khách tự dựng backend của mình. Hướng này rẻ hơn cho nhóm nhưng cần khách có kiến thức kỹ thuật.

Để bán được, nhóm cần giải quyết các hạn chế ở mục trên, nhất là chứng chỉ TLS, hỗ trợ nhiều thiết bị và thu hồi token. Chi phí vận hành đám mây phải chia cho số thiết bị đang chạy: chi phí hạ tầng hiện chủ yếu là máy EC2, khoảng 10 USD mỗi tháng theo tính toán của nhóm. Số thiết bị tối thiểu để hòa vốn: [điền sau: tính theo giá bán của Tiến].

<!-- owner: tien -->
### Giá thành và giá bán dự kiến

[Tiến viết: giá thành khi làm 100 bộ, giá bán dự kiến.]
