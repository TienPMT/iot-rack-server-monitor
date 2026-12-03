# Cải tiến xác thực và quản lý người dùng — rủi ro và giải pháp

Tài liệu đề xuất các hướng mở rộng phần xác thực của hệ thống giám sát tủ rack. Mỗi cải tiến
nêu rõ rủi ro bảo mật đi kèm, cách một cuộc tấn công có thể diễn ra, và giải pháp phòng chống.
Đây là phần phân tích thiết kế cho giai đoạn phát triển tiếp theo, chưa triển khai trong phạm vi đồ án.

## 1. Xác thực hai lớp (2FA) bằng mã OTP

**Mô tả cải tiến:** ngoài mật khẩu, người dùng nhập thêm một mã dùng một lần (OTP) gửi qua email
hoặc tạo bằng ứng dụng Authenticator, để bảo vệ tài khoản admin.

**Rủi ro đi kèm:** nếu cơ chế OTP làm sơ sài, nó có thể bị dò hoặc bị vượt qua, tạo cảm giác an toàn giả.

**Cách tấn công hoạt động:** kẻ tấn công biết mật khẩu (qua lộ dữ liệu) rồi dò mã OTP. Mã OTP
thường chỉ 6 chữ số, nếu máy chủ không giới hạn số lần nhập thì có thể thử hết một triệu khả năng.
Một hướng khác là lừa người dùng đọc mã OTP qua trang đăng nhập giả (phishing).

**Giải pháp:**
- Giới hạn số lần nhập OTP (ví dụ 5 lần rồi khóa), đặt thời gian hết hạn ngắn (30 đến 60 giây).
- Ưu tiên OTP theo thời gian (TOTP) trên ứng dụng thay vì gửi qua SMS (SMS dễ bị chiếm SIM).
- Ràng buộc mã OTP với đúng phiên đăng nhập đang chờ, không cho dùng lại.

## 2. Đăng nhập bằng tài khoản Google (OAuth 2.0)

**Mô tả cải tiến:** cho phép đăng nhập nhanh bằng Google thay vì tạo mật khẩu riêng.

**Rủi ro đi kèm:** luồng OAuth nếu cấu hình sai sẽ để lộ mã ủy quyền hoặc cho phép chuyển hướng
tới trang của kẻ tấn công.

**Cách tấn công hoạt động:** kẻ tấn công lợi dụng lỗi chuyển hướng mở (open redirect): đặt địa chỉ
trả về trỏ tới trang của chúng, khiến mã ủy quyền của nạn nhân bị gửi về cho kẻ tấn công, từ đó
đăng nhập dưới danh nghĩa nạn nhân. Một kiểu khác là giả mạo yêu cầu chéo trang (CSRF) trong bước
callback khi thiếu tham số chống giả mạo.

**Giải pháp:**
- Dùng tham số `state` ngẫu nhiên cho mỗi lần đăng nhập và kiểm tra lại ở bước callback (chống CSRF).
- Dùng PKCE để mã ủy quyền không thể bị dùng lại nếu bị lộ.
- Chỉ chấp nhận đúng danh sách địa chỉ chuyển hướng đã đăng ký, không nhận địa chỉ tùy ý.

## 3. Phân quyền nhiều vai trò (viewer, operator, admin)

**Mô tả cải tiến:** thay vì chỉ có user và admin, thêm vai trò trung gian: viewer chỉ xem,
operator được điều khiển, admin được đổi cấu hình.

**Rủi ro đi kèm:** càng nhiều vai trò càng dễ sót chỗ kiểm tra quyền, dẫn tới leo thang đặc quyền.

**Cách tấn công hoạt động:** kẻ tấn công có tài khoản viewer gọi thẳng API dành cho operator hoặc
admin bằng công cụ như Postman. Nếu lập trình viên chỉ ẩn nút trên giao diện mà quên kiểm tra quyền
ở máy chủ, lệnh vẫn được thực thi. Đây là lỗi broken access control.

**Giải pháp:**
- Kiểm tra quyền ở máy chủ cho từng API, không dựa vào việc ẩn nút trên giao diện.
- Áp dụng nguyên tắc đặc quyền tối thiểu: mặc định từ chối, chỉ mở đúng quyền cần thiết cho từng vai trò.
- Viết kiểm thử tự động cho từng cặp vai trò và API để không bỏ sót.

## 4. Phiên đăng nhập dài với refresh token

**Mô tả cải tiến:** giữ đăng nhập lâu bằng cách cấp thêm refresh token để tự động làm mới access token
đã hết hạn, đỡ phải đăng nhập lại.

**Rủi ro đi kèm:** refresh token sống lâu, nếu bị đánh cắp sẽ cho phép truy cập kéo dài.

**Cách tấn công hoạt động:** kẻ tấn công đánh cắp refresh token (qua lỗ hổng XSS trên trình duyệt
hoặc lưu token sai chỗ) rồi dùng nó xin access token mới liên tục, duy trì quyền truy cập dù nạn nhân
đã đổi mật khẩu.

**Giải pháp:**
- Lưu refresh token trong cookie `HttpOnly` để mã JavaScript không đọc được (giảm rủi ro XSS).
- Xoay vòng refresh token: mỗi lần dùng cấp token mới và vô hiệu token cũ, phát hiện được việc dùng lại.
- Cho phép thu hồi toàn bộ refresh token khi đổi mật khẩu hoặc khi phát hiện bất thường.
