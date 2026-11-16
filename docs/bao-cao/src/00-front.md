<!-- Trang bìa, lời cam đoan, lời cảm ơn, bảng phân công, mục lục, danh mục. Do Trí giữ. -->

:::cover
title: HỆ THỐNG GIÁM SÁT VÀ ĐIỀU KHIỂN MÔI TRƯỜNG TỦ RACK MÁY CHỦ DỰA TRÊN ESP32, MQTT VÀ ĐIỆN TOÁN ĐÁM MÂY
subtitle: BÁO CÁO BÀI TẬP LỚN
course: Internet of Things
advisor: TS. Lê Ngọc Hiếu
place: TP. Hồ Chí Minh
date: tháng 11 năm 2026
student: 2001230806 | Phan Minh Tiến | 14DHTH16
student: 2001230977 | Phan Thanh Trí | 14DHTH16
student: 2001230855 | Phạm Anh Tuấn | 14DHTH11
student: | Thiều Quốc Nam |
:::

#! Lời cam đoan

Nhóm chúng em xin cam đoan báo cáo này là kết quả làm việc của cả nhóm 4 sinh viên, thực hiện dưới sự hướng dẫn của TS. Lê Ngọc Hiếu. Các nội dung, số liệu và sản phẩm trong báo cáo do nhóm tự thiết kế, lập trình, đo đạc và viết lại. Tài liệu tham khảo đều được trích dẫn nguồn. Phần có dùng công cụ trí tuệ nhân tạo hỗ trợ được khai trong phụ lục.

Nhóm xin chịu trách nhiệm về tính trung thực của báo cáo.

:::sign

#! Lời cảm ơn

Nhóm chúng em xin gửi lời cảm ơn chân thành đến TS. Lê Ngọc Hiếu, người đã giảng dạy học phần Internet of Things và góp ý cho đề tài trong suốt quá trình thực hiện. Những nhận xét của thầy giúp nhóm xác định rõ yêu cầu và chỉnh lại hướng làm việc.

Nhóm cũng xin cảm ơn Khoa Công nghệ thông tin, Trường Đại học Công Thương TP. Hồ Chí Minh đã tạo điều kiện về kiến thức và môi trường học tập để nhóm hoàn thành bài tập lớn này.

:::sign

#! Bảng phân công nhiệm vụ

| STT | Họ tên - MSSV | Nhiệm vụ | Mức độ hoàn thành |
|---|---|---|---|
| 1 | Phan Minh Tiến - 2001230806 | Phần cứng và mạch thật, lắp ráp, số đo điện, bảng giá linh kiện (BOM), chương 1 (bài toán, khảo sát, so sánh sản phẩm, giá thành), datasheet linh kiện | [điền sau] |
| 2 | Phan Thanh Trí - 2001230977 | Nhóm trưởng. Backend, rule engine, đo độ trễ, deploy AWS, firmware chịu lỗi, hiệu chuẩn cảm biến, biên tập báo cáo | [điền sau] |
| 3 | Phạm Anh Tuấn - 2001230855 | Frontend: dashboard realtime, lịch sử, điều khiển, cấu hình luật, đăng nhập, giao diện điện thoại | [điền sau] |
| 4 | Thiều Quốc Nam | Bảo mật (threat model, thử tấn công), kiểm thử, bảng test case, đo độ trễ và tỉ lệ mất gói, Postman, nhật ký họp | [điền sau] |

#! Mục lục

:::toc

#! Danh mục các ký hiệu và chữ viết tắt

| Viết tắt | Tiếng Anh | Tiếng Việt |
|---|---|---|
| ACK | Acknowledgement | Bản tin xác nhận đã nhận lệnh |
| AI | Artificial Intelligence | Trí tuệ nhân tạo |
| API | Application Programming Interface | Giao diện lập trình ứng dụng |
| AWS | Amazon Web Services | Dịch vụ điện toán đám mây của Amazon |
| BOM | Bill of Materials | Bảng kê vật tư, linh kiện |
| CA | Certificate Authority | Tổ chức cấp chứng chỉ số |
| DHT | Digital Humidity and Temperature | Dòng cảm biến nhiệt độ và độ ẩm số |
| DO | Digital Output | Ngõ ra số |
| EC2 | Elastic Compute Cloud | Máy chủ ảo của AWS |
| ERD | Entity Relationship Diagram | Sơ đồ quan hệ thực thể |
| FR | Functional Requirement | Yêu cầu chức năng |
| GPIO | General Purpose Input/Output | Chân vào/ra đa dụng |
| HTTP | Hypertext Transfer Protocol | Giao thức truyền siêu văn bản |
| HTTPS | HTTP Secure | HTTP có mã hóa TLS |
| IoT | Internet of Things | Internet vạn vật |
| JSON | JavaScript Object Notation | Định dạng dữ liệu văn bản dạng đối tượng |
| JWT | JSON Web Token | Mã thông báo xác thực JSON |
| LWT | Last Will and Testament | Tin nhắn di chúc khi mất kết nối |
| MCU | Microcontroller Unit | Vi điều khiển |
| MQTT | Message Queuing Telemetry Transport | Giao thức nhắn tin telemetry |
| OTA | Over-The-Air | Cập nhật firmware qua mạng không dây |
| QoS | Quality of Service | Mức đảm bảo chuyển tin |
| REST | Representational State Transfer | Kiểu kiến trúc API dựa trên HTTP |
| TCP | Transmission Control Protocol | Giao thức điều khiển truyền |
| TLS | Transport Layer Security | Bảo mật tầng truyền tải |
| TTL | Time To Live | Thời gian tồn tại của dữ liệu |
| UTC | Coordinated Universal Time | Giờ phối hợp quốc tế |
| UUID | Universally Unique Identifier | Mã định danh duy nhất toàn cục |
| WSS | WebSocket Secure | WebSocket có mã hóa TLS |

#! Danh mục hình

:::lof

#! Danh mục bảng

:::lot
