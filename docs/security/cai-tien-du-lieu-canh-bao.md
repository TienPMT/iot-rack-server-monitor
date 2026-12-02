# Cải tiến dữ liệu, cảnh báo và tích hợp — rủi ro và giải pháp

Tài liệu đề xuất các hướng mở rộng phần dữ liệu, cảnh báo và tích hợp bên ngoài. Mỗi cải tiến nêu rõ
rủi ro bảo mật đi kèm, cách tấn công có thể diễn ra, và giải pháp. Đây là phân tích thiết kế cho giai
đoạn phát triển tiếp theo, chưa triển khai trong phạm vi đồ án.

## 1. Gửi cảnh báo qua Email, Telegram hoặc Zalo

**Mô tả cải tiến:** khi quá nhiệt hoặc rò nước, hệ thống tự gửi tin nhắn cảnh báo cho quản trị viên
qua email hoặc ứng dụng chat.

**Rủi ro đi kèm:** kênh cảnh báo có thể bị lợi dụng để spam hoặc để khai thác máy chủ (gửi yêu cầu
tới địa chỉ nội bộ).

**Cách tấn công hoạt động:** nếu cho phép cấu hình địa chỉ webhook tùy ý, kẻ tấn công đặt webhook trỏ
vào địa chỉ nội bộ của máy chủ (ví dụ `http://localhost:...`) để máy chủ tự gửi yêu cầu vào mạng nội bộ,
lấy thông tin không được phép. Đây là tấn công giả mạo yêu cầu phía máy chủ (SSRF). Một hướng khác là
tạo cảnh báo giả liên tục để gây nhiễu hoặc làm người dùng bỏ qua cảnh báo thật.

**Giải pháp:**
- Chỉ cho gửi tới danh sách dịch vụ đã duyệt, chặn các địa chỉ nội bộ và dải IP riêng.
- Giới hạn tần suất gửi cảnh báo, gộp nhiều cảnh báo giống nhau.
- Ký hoặc kèm mã bí mật trong mỗi cảnh báo để bên nhận xác minh đúng nguồn gửi.

## 2. Mở API công khai cho bên thứ ba

**Mô tả cải tiến:** cung cấp API để đối tác hoặc ứng dụng khác lấy số liệu giám sát bằng khóa API.

**Rủi ro đi kèm:** API mở rộng ra ngoài làm tăng nguy cơ lộ dữ liệu và bị truy cập vượt quyền.

**Cách tấn công hoạt động:** kẻ tấn công lấy được một khóa API (do lộ trong mã nguồn phía trình duyệt
hoặc trong kho mã công khai) rồi gọi API lấy toàn bộ dữ liệu. Nếu API trả dữ liệu theo mã định danh mà
không kiểm tra quyền sở hữu, kẻ tấn công đổi mã định danh để xem dữ liệu của tủ hoặc người dùng khác
(broken object level authorization).

**Giải pháp:**
- Cấp khóa API theo phạm vi hẹp (chỉ đọc đúng tủ được phép), có thể thu hồi và có hạn dùng.
- Kiểm tra quyền sở hữu cho từng bản ghi trước khi trả về, không tin mã định danh do client gửi.
- Giới hạn tần suất gọi theo khóa, ghi nhật ký truy cập để phát hiện lạm dụng.

## 3. Lưu lịch sử dài hạn và phân tích dữ liệu

**Mô tả cải tiến:** giữ dữ liệu cảm biến nhiều tháng để vẽ biểu đồ xu hướng và dự báo sự cố.

**Rủi ro đi kèm:** kho dữ liệu càng lớn và càng lâu thì hậu quả nếu bị lộ càng nặng.

**Cách tấn công hoạt động:** kẻ tấn công khai thác một lỗ hổng (ví dụ lộ chuỗi kết nối cơ sở dữ liệu
hoặc một API đọc không kiểm tra quyền) để tải toàn bộ lịch sử. Với dữ liệu dài hạn, chúng có thể suy ra
quy luật hoạt động của hạ tầng (khi nào vắng người, khi nào tải thấp) để chọn thời điểm tấn công vật lý.

**Giải pháp:**
- Mã hóa dữ liệu khi lưu trữ và giới hạn quyền truy cập cơ sở dữ liệu theo đúng nhu cầu.
- Chỉ giữ dữ liệu trong thời gian cần thiết, tự xóa dữ liệu quá hạn (ví dụ TTL như hệ thống đang dùng).
- Ghi nhật ký truy cập dữ liệu và cảnh báo khi có truy xuất khối lượng lớn bất thường.

## 4. Chia sẻ dashboard bằng đường liên kết công khai

**Mô tả cải tiến:** tạo đường liên kết để xem dashboard mà không cần đăng nhập, tiện cho việc trình chiếu.

**Rủi ro đi kèm:** đường liên kết công khai nếu dễ đoán sẽ bị truy cập trái phép.

**Cách tấn công hoạt động:** nếu liên kết chia sẻ chỉ gắn một mã ngắn hoặc một số thứ tự, kẻ tấn công
dò các mã liền kề để tìm ra dashboard đang mở, xem được số liệu mà không cần tài khoản.

**Giải pháp:**
- Dùng mã ngẫu nhiên đủ dài và khó đoán cho mỗi liên kết chia sẻ, kèm thời gian hết hạn.
- Cho phép thu hồi liên kết bất cứ lúc nào và chỉ chia sẻ quyền xem, không kèm quyền điều khiển.
- Ghi nhật ký các lượt truy cập qua liên kết chia sẻ.
