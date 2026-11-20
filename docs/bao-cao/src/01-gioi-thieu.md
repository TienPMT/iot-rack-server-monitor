<!-- owner: tien -->
# Giới thiệu đề tài

## Bối cảnh và lý do chọn đề tài

Tại Việt Nam, các doanh nghiệp nhỏ và vừa, trường học, phòng khám và chuỗi bán lẻ thường đặt từ một đến vài tủ rack máy chủ ở góc văn phòng, kho phụ hoặc gầm cầu thang và làm mát bằng máy lạnh dân dụng. Theo khuyến nghị ASHRAE TC 9.9 [1], khí nạp máy chủ cần duy trì từ 18 đến 27 °C và độ ẩm dưới 60 %RH. Khi vắng người trực ban đêm hoặc dịp lễ, các tủ rack nhỏ đối mặt ba rủi ro vật lý:

- Quá nhiệt cục bộ khi máy lạnh hỏng, nhảy aptomat hoặc quạt tủ ngừng quay làm nhiệt độ vượt 45 đến 50 °C sau vài chục phút, gây lỗi ổ cứng và sập nguồn.
- Độ ẩm vượt 85 %RH vào mùa mưa nồm hoặc khi điều hòa ngắt đột ngột gây ngưng tụ hơi nước, oxy hóa mạch và chập điện.
- Rò rỉ nước từ ống xả dàn lạnh treo phía trên tủ hoặc thấm dột trần dễ gây chập cháy trực tiếp bộ nguồn.

Hiện nhiều đơn vị nhỏ chỉ treo nhiệt kế cơ hoặc chỉ biết sự cố khi mạng đã ngắt. Do đó, nhóm xây dựng hệ thống giám sát và điều khiển môi trường tủ rack chi phí thấp dựa trên ESP32, giao thức MQTT qua TLS và điện toán đám mây.

## Phân tích nhu cầu và thị trường Việt Nam

Nhóm phân tích năm câu hỏi thị trường tại Việt Nam bằng số liệu kiểm chứng. Thứ nhất, về đối tượng gặp vấn đề, Sách trắng Doanh nghiệp Việt Nam 2025 của Cục Thống kê [2] ghi nhận hơn 940.000 doanh nghiệp đang hoạt động, khối nhỏ và vừa chiếm 97% đến 98%, tập trung tại TP. Hồ Chí Minh khoảng 30% và Hà Nội khoảng 20%. Cùng hàng nghìn trường học, phòng khám và cửa hàng vận hành 1 đến 3 tủ rack 6U đến 27U không ca trực đêm, đây là tệp người dùng trực tiếp lớn nhất.

Thứ hai, về thiệt hại, báo cáo Annual Outage Analysis 2024 của Uptime Institute [3] chỉ ra sự cố làm mát và môi trường chiếm 15% đến 20% ca sập phòng máy nghiêm trọng, nhưng 80% phòng ngừa được nhờ cảnh báo sớm. Với tủ rack doanh nghiệp nhỏ trị giá 50 đến 250 triệu đồng, một đêm quá nhiệt hoặc rò nước gây hỏng thiết bị 15 đến 80 triệu đồng và 4 đến 48 giờ ngừng giao dịch.

Thứ ba, về quy mô thị trường, bên cạnh hơn 910.000 doanh nghiệp nhỏ và vừa theo Cục Thống kê [2], báo cáo năm 2025 của Savills Việt Nam [4] ghi nhận thị trường trung tâm dữ liệu trong nước đạt 1,04 tỷ USD với công suất 524,7 MW và dự báo vượt 3 tỷ USD năm 2030. Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân [5] càng thúc đẩy lưu trữ máy chủ nội địa.

Thứ tư, về sản phẩm đang bán tại Việt Nam ở Hình 1.1, phân khúc cao có Schneider Electric NetBotz 750 giá 158.794.020 đồng và Testo 160 TH giá 9.090.000 đồng. Tầm trung có Elitech RCW-800W-THE giá 3.564.000 đồng, còn giá thấp có Sonoff TH10 khoảng 430.000 đồng kèm đầu dò.

![Hình 1.1: Giá bán niêm yết thực tế của bốn thiết bị giám sát môi trường tại thị trường Việt Nam](tien-1.jpg)

Để kiểm chứng thực tế vận hành, nhóm khảo sát năm trường hợp. Trường hợp một khảo sát thực địa ngày 17/11/2026 tại cửa hàng Circle K đường Lê Trọng Tấn, quận Tân Phú, TP. Hồ Chí Minh như Hình 1.2, nơi tủ rack treo sát trần trên quầy POS phải mở hé cửa thoát nhiệt và không có cảm biến bảo vệ.

![Hình 1.2: Hiện trạng tủ rack mạng treo trần tại cửa hàng Circle K đường Lê Trọng Tấn ngày 17/11/2026](tien-2.jpg)

Trường hợp hai trên VnExpress [6] ghi nhận sự cố nguồn và làm mát tại VinaData TP. Hồ Chí Minh làm nhiều báo giảm 30% lượt xem, người kinh doanh trực tuyến Đức Hoàng nêu nguyên văn: "Ứng dụng này lỗi suốt ngày hôm qua khiến cửa hàng chúng tôi thiệt hại không nhỏ" [6]. Trường hợp ba trên báo Tuổi Trẻ [7] ghi nhận vụ cháy pin làm hỏng điều hòa nhiệt ẩm trung tâm dữ liệu gây tê liệt hàng trăm dịch vụ, ảnh lưu tại Hình B.7 Phụ lục B.

Trường hợp bốn trên diễn đàn VnPro [8] chỉ rõ văn phòng thường tắt điều hòa sau 19 giờ trong khi server tỏa nhiệt suốt đêm, kỹ thuật viên thuongnet nhận định nguyên văn: "Máy lạnh cho phòng server là một trong những vấn đề mà người ta thường không nhận thấy cho đến khi đã quá muộn" [8], còn thành viên khác phản hồi nguyên văn: "Giải pháp hay, tuy nhiên sẽ phải tốn thêm chi phí mua thiết bị" [9]. Trường hợp năm từ hồ sơ nhà thầu ATPro tại Công ty Phước Trường An [10] và Công ty Lạc Việt [11] ở Hình B.8 Phụ lục B phải đóng tủ công nghiệp HMI EMKO 7 inch kèm cảm biến RS485 vượt ngân sách phòng máy nhỏ.

Thứ năm, về thương mại hóa, người dùng trực tiếp là quản trị viên mạng còn người chi trả là chủ doanh nghiệp, trường học hoặc nhà thầu cơ điện. Ở quy mô lô 100 bộ dùng mạch PCB hai lớp và vỏ ABS, giá thành ước đạt 365.000 đồng mỗi bộ, giá bán dự kiến 790.000 đồng kèm gói đám mây tùy chọn 50.000 đồng mỗi tháng.

## Khảo sát sản phẩm tương tự và điểm khác biệt

Bảng 1.1 đối sánh bốn thiết bị thương mại ở Hình 1.1 với hệ thống của nhóm, qua đó nổi bật bốn điểm khác biệt:

Bảng 1.1: So sánh các sản phẩm giám sát môi trường đang bán tại Việt Nam và hệ thống của nhóm

| Tiêu chí | NetBotz 750 | Testo 160 TH | Elitech RCW-800W | Sonoff TH10 | Hệ thống của nhóm |
|---|---|---|---|---|---|
| Giá niêm yết | 158.794.020 đ | 9.090.000 đ | 3.564.000 đ | 290.000 đ, kèm dò ~430.000 đ | Mẫu 368.079 đ, bán 790.000 đ |
| Đại lượng đo | Nhiệt, ẩm, cửa, rò nước | Nhiệt độ và độ ẩm | Nhiệt độ và độ ẩm | 1 đầu dò nhiệt ẩm đơn | Nhiệt, ẩm và rò nước đồng thời |
| Điều khiển tải | Ngõ relay tủ rack, SNMP | Chỉ cảnh báo đám mây | Còi tại chỗ và báo app | Đóng cắt 1 ngõ theo ngưỡng đơn | 4 luật kết hợp và điều khiển tay |
| Khi mất mạng | Tự xử lý cục bộ | Bộ nhớ đệm, không bật tải | Ghi nhớ trong, không bật tải | Cục bộ giới hạn 1 cảm biến | Luật dự phòng sau 30 giây mất MQTT |
| Hạ tầng dữ liệu | Máy chủ riêng đắt đỏ | Đám mây đóng Testo Cloud | Đám mây đóng Elitech iCold | Đám mây hãng ngoài eWeLink | Máy chủ riêng AWS, MQTT TLS, JWT |

- Đo đồng thời nhiệt độ, độ ẩm và rò nước kèm đóng cắt tải với chi phí linh kiện dưới 500.000 đồng.
- Điều khiển hai tầng gồm bốn luật đám mây và luật tự trị tại chỗ sau 30 giây mất MQTT.
- Tự chủ cơ sở dữ liệu riêng cùng phân quyền tối thiểu cho từng tài khoản trên broker.
- Đo kiểm định lượng độ trễ khứ hồi nhờ gắn mã lệnh và bản tin xác nhận ACK.

## Mục tiêu và phạm vi

Nhóm đặt ra bốn mục tiêu định lượng để đối chiếu tại chương kiểm thử:

- Đọc nhiệt độ, độ ẩm và rò nước mỗi 5 giây, lọc mẫu lỗi, sai số sau hiệu chuẩn trong khoảng 0,3 °C và 2 %RH.
- Thực thi bốn luật tự động đổi ngưỡng từ giao diện cùng chế độ thủ công, độ trễ khứ hồi p95 dưới 2 giây.
- Phát hiện rớt mạng qua LWT, bật luật dự phòng sau 30 giây mất MQTT và khôi phục trạng thái nhờ bản tin retained.
- Vận hành liên tục 7 ngày trên đám mây với ít nhất 48 giờ không can thiệp, chi phí linh kiện dưới 1.000.000 đồng.

Về phạm vi, hệ thống triển khai cho một tủ rack định danh rack01, dùng relay một kênh đóng cắt quạt làm mát và đèn còi AD16-22SM ở 12 V DC, không đấu lưới 220 V AC và giữ lệnh cắt nguồn khẩn cấp ở mức cảnh báo logic.
