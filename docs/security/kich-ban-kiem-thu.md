# Kịch bản kiểm thử

Bảng kịch bản kiểm thử cho hệ thống giám sát tủ rack. Chia hai nhóm: kiểm thử bảo mật
(chạy trên máy cục bộ, đã kiểm chứng) và kiểm thử cấp hệ thống (chạy khi quay clip với phần cứng).

## 1. Kiểm thử bảo mật (đã kiểm chứng trên backend cục bộ)

Tái hiện bằng `demo/attack-bruteforce.js`, `demo/attack-authz.js` và Postman collection
(`docs/api/rack-monitor.postman_collection.json`).

| ID | Kịch bản | Bước thực hiện | Mong đợi | Thực tế | Đạt |
|----|----------|----------------|----------|---------|-----|
| TC01 | Dò mật khẩu đăng nhập | Gửi `POST /api/login` sai mật khẩu 6 lần | Từ lần 6 bị chặn, trả 429 | Lần 6 trả 429 | Đạt |
| TC02 | Tự đăng ký quyền admin | `POST /api/register` kèm `role: admin` rồi đăng nhập | Quyền nhận được là user | Trả về user | Đạt |
| TC03 | Gọi API khi thiếu token | `GET /api/history` không kèm token | Trả 401 | 401 | Đạt |
| TC04 | Dùng token giả mạo | `GET /api/history` với token sai | Trả 401 | 401 | Đạt |
| TC05 | User gọi API quản trị | User đăng nhập rồi `PUT /api/rules` | Trả 403 | 403 | Đạt |
| TC06 | Admin đổi luật hợp lệ | Admin gọi `PUT /api/rules` | Trả 200, lưu cấu hình | 200 | Đạt |
| TC07 | Telemetry ngoài dải đo | Gửi bản tin nhiệt độ ngoài khoảng -40..80 | Bỏ qua, không lưu | Bị bỏ qua | Đạt |
| TC08 | Điều khiển khi đang tự động | `POST /api/control` lúc chế độ auto | Trả 409 | 409 | Đạt |
| TC09 | Tham số lịch sử sai | `GET /api/history?range=5h` | Trả 400 | 400 | Đạt |

Ghi chú TC02 (03/12): từ bản đăng ký chờ duyệt, `POST /api/register` kèm `role: admin` trả 201 với `status: pending`, đăng nhập trả 403 cho tới khi admin duyệt. Sau khi duyệt, quyền vẫn là user. Kiểm lại bằng `demo/attack-authz.js` ngày 03/12: đạt.

## 2. Kiểm thử cấp hệ thống (chạy khi quay clip)

Cột Thực tế và Đạt điền khi chạy thật trên phần cứng, ghi kèm số đo (ví dụ "offline sau 18 giây").

| ID | Kịch bản | Bước thực hiện | Mong đợi | Thực tế | Đạt |
|----|----------|----------------|----------|---------|-----|
| TC10 | Mất Wi-Fi | Rút router khoảng 60 giây rồi bật lại | Dashboard báo offline trong 15-20 giây; ESP32 chạy luật dự phòng sau 30 giây; bật lại tự kết nối | | |
| TC11 | Mất nguồn | Rút điện mạch rồi cắm lại | Relay về đúng trạng thái lệnh cuối (retained) | | |
| TC12 | Cảm biến lỗi | Rút điện, tháo dây DATA của DHT22, cấp điện lại | Dashboard báo "Lỗi cảm biến", vẫn báo rò nước | | |
| TC13 | Rò nước | Nhỏ nước lên cảm biến nước | Dashboard báo rò nước, còi bật | | |
| TC14 | Quá nhiệt | Hơ nóng cảm biến vượt ngưỡng quạt | Relay quạt bật | | |
| TC15 | Hiển thị realtime | Để thiết bị gửi dữ liệu, quan sát dashboard không bấm F5 | Số đổi trong 5 giây, không cần tải lại | | |
| TC16 | Responsive điện thoại | Mở dashboard ở bề rộng 375 px | Không vỡ bố cục, đủ chức năng | | |
