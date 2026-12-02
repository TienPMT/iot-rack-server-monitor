# Khảo sát thị trường Việt Nam và phỏng vấn người dùng thực tế

Tài liệu này tổng hợp các số liệu thị trường đã được kiểm chứng nguồn gốc, bảng đối chiếu sản phẩm thương mại và kết quả phỏng vấn người dùng phục vụ Chương 1 của báo cáo.

## 1. Số liệu thị trường và mức độ sự cố (đã kiểm chứng)

- **Quy mô doanh nghiệp Việt Nam:** Theo **Sách trắng Doanh nghiệp Việt Nam năm 2025** của Cục Thống kê (số liệu tính đến **31/12/2024**), cả nước có **940.078 doanh nghiệp đang hoạt động**, trong đó khối doanh nghiệp nhỏ và vừa (gồm siêu nhỏ, nhỏ và vừa) chiếm **gần 98%**, tập trung nhiều tại TP. Hồ Chí Minh và Hà Nội.
- **Thị trường trung tâm dữ liệu trong nước:** Báo cáo năm 2025 của Savills Việt Nam ghi nhận quy mô thị trường đạt `1,04 tỷ USD` với công suất `524,7 MW` và dự báo vượt `3 tỷ USD` vào năm 2030.
- **Thống kê sự cố hạ tầng (Uptime Institute — Annual Outage Analysis 2024):** Sự cố làm mát chiếm khoảng **13% đến 14%** các ca ngừng dịch vụ hạ tầng vật lý nghiêm trọng. Khoảng **80%** đơn vị vận hành nhận định sự cố nghiêm trọng gần nhất có thể phòng ngừa được nhờ quy trình, cấu hình và quản lý vận hành tốt hơn, trong đó việc giám sát liên tục giúp phát hiện sớm bất thường trước khi thiết bị quá nhiệt.

## 2. So sánh các sản phẩm thương mại đang bán tại Việt Nam

Ảnh đối chiếu niêm yết giá và minh chứng khảo sát thực địa được lưu tại [`../hardware/images/survey/`](../hardware/images/survey/).

| Tiêu chí | Schneider NetBotz 750 | Testo 160 TH | Elitech RCW-800W | Sonoff TH10 | Hệ thống của nhóm |
|---|---|---|---|---|---|
| **Giá niêm yết** | 158.794.020 đ | 9.090.000 đ | 3.564.000 đ | 290.000 đ (kèm dò ~430.000 đ) | Nguyên mẫu 368.079 đ, dự kiến bán **790.000 đ** |
| **Đại lượng đo** | Nhiệt, ẩm, cửa, rò nước | Nhiệt độ và độ ẩm | Nhiệt độ và độ ẩm | 1 đầu dò nhiệt ẩm đơn | Nhiệt, ẩm và rò nước đồng thời |
| **Điều khiển tải** | Ngõ relay tủ rack, SNMP | Chỉ cảnh báo đám mây | Còi tại chỗ và báo app | Đóng cắt 1 ngõ theo ngưỡng đơn | 4 luật kết hợp & điều khiển tay |
| **Khi mất mạng** | Tự xử lý cục bộ | Bộ nhớ đệm, không bật tải | Ghi nhớ trong, không bật tải | Cục bộ giới hạn 1 cảm biến | Luật dự phòng sau 30 s mất MQTT |
| **Hạ tầng dữ liệu** | Máy chủ riêng đắt đỏ | Đám mây đóng Testo Cloud | Đám mây đóng Elitech iCold | Đám mây eWeLink | Máy chủ riêng, MQTT TLS, JWT |

## 3. Phỏng vấn 3 người dùng thực tế (ẩn danh)

### Người dùng 1 — Quản lý cửa hàng Circle K (đường Lê Trọng Tấn, TP. HCM)
- **Quy mô:** 1 khu vực trong kho phía sau cửa hàng đặt thiết bị mạng và đầu ghi camera.
- **Sự cố từng gặp:** Từng gặp sự cố cúp điện nhiều giờ khiến trong kho nóng hầm; khi có điện lại thì đường truyền mạng và máy tính tiền bị chập chờn.
- **Theo dõi hiện tại:** Chưa có thiết bị giám sát nhiệt độ hay rò nước.
- **Phản hồi giá 790.000 đ & người duyệt chi:** Ngại không dám tự quyết vì cửa hàng vận hành theo chuỗi nên không tự mua thiết bị ngoài lắp đặt, phải chờ quản lý khu vực hoặc công ty tổng phê duyệt.
- **Trích dẫn:** *"Đợt cúp điện kho rất nóng, có điện lại mạng chập chờn, nhưng cửa hàng chuỗi không tự mua thiết bị ngoài mà phải chờ công ty tổng duyệt."*

### Người dùng 2 — Kỹ thuật viên lắp đặt tủ mạng / server cho doanh nghiệp nhỏ
- **Quy mô:** Thi công nhiều công ty nhỏ, mỗi nơi thường chỉ có 1 tủ mạng đặt trong góc kho hoặc dưới dàn lạnh máy điều hòa.
- **Sự cố từng gặp:** Nhiều chỗ bị nước máy lạnh nhỏ vào làm hỏng thiết bị chia mạng (switch), hoặc tắt máy lạnh cuối tuần khiến tủ quá nhiệt và thiết bị bị treo.
- **Theo dõi hiện tại:** Đa số không lắp cảm biến bảo vệ, cùng lắm chỉ gắn một quạt tản nhiệt quay suốt ngày.
- **Phản hồi giá 790.000 đ (cloud 50.000 đ/tháng) & người duyệt chi:** Đánh giá giá phần cứng 790.000 đồng khá mềm, dễ trao đổi với chủ doanh nghiệp nhưng cần chứng minh độ bền chạy 24/7; phí thuê bao 50.000 đồng/tháng khiến khách nhỏ ngại đóng định kỳ. Người duyệt chi là chủ công ty.
- **Trích dẫn:** *"Nhiều công ty nhỏ để tủ trong góc kho nên từng bị nước máy lạnh nhỏ vào hư switch. Giá khoảng bảy trăm nghìn thì dễ nói chuyện với chủ, nhưng phí 50 nghìn mỗi tháng khách hay ngại."*

### Người dùng 3 — Nhân viên trực ca quán net
- **Quy mô:** Khoảng 40 đến 50 máy trạm, thùng máy chủ đặt trong quầy thu ngân.
- **Sự cố từng gặp:** Chưa gặp hư hỏng nặng hay rò nước, nhưng buổi trưa trời nóng máy chủ kêu ồn và dàn máy hay bị giật lag.
- **Theo dõi hiện tại:** Không có thiết bị đo nhiệt độ hay cảm biến bảo vệ; khi nóng hoặc lag thì chĩa quạt cây trực tiếp vào thùng máy hoặc gọi báo chủ quán.
- **Phản hồi giá 790.000 đ (cloud 50.000 đ/tháng) & người duyệt chi:** Nhân viên đứng quầy không rành kỹ thuật nên không tự đánh giá được; mọi quyết định mua sắm hoàn toàn do chủ quán quyết định.
- **Trích dẫn:** *"Trưa nóng thấy máy lag thì tôi chĩa quạt cây vào thùng máy, còn mua thiết bị hay không do chủ quán quyết định."*
