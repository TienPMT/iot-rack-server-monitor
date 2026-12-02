# Bằng chứng an toàn & bảo mật

Thư mục này chứa ảnh bằng chứng cho Chương "An toàn và bảo mật" của báo cáo.
Mọi ảnh đã được **che thông tin nhạy cảm** (địa chỉ broker, mật khẩu, IP máy chủ, tên tài khoản)
bằng ô đen trước khi đưa vào đây.

| Tệp | Nội dung | Che |
|---|---|---|
| `wireshark-1883-khong-tls.png` | Bắt gói MQTT cổng 1883, đọc rõ topic và JSON (chưa mã hóa) | Không cần (broker local) |
| `wireshark-8883-co-tls.png` | Bắt gói cổng 8883, chỉ thấy "TLS Application Data" (đã mã hóa) | Che host broker |
| `acl-control-bi-chan.png` | Tài khoản dashboard publish `rack01/control` nhưng không có tác dụng | Che host broker |
| `acl-telemetry-bi-chan.png` | Tài khoản dashboard publish telemetry giả 99 độ, không vào được hệ thống | Che host broker |
| `bcrypt-password.png` | Trường `password` trong collection `users` dạng bcrypt `$2b$...` | Che username |

Script tấn công tương ứng nằm ở thư mục [`demo/`](../../demo/).
