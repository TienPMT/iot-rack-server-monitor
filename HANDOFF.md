# HANDOFF: Chuyển frontend sang React (Tuấn)

Cập nhật: 2026-11-27. Kế hoạch đầy đủ: `docs/superpowers/plans/2026-11-26-frontend-react.md` (18 bước, mỗi bước 1 commit + 1 PR).

## Cách làm PR

PR xếp chồng (stacked), **không merge**: nhánh bước N tách từ nhánh bước N-1, PR bước N có base là nhánh bước N-1. PR bước 1 có base `feat/chart-zoom` (commit zoom `03be27d` chưa vào `master`). Khi merge phải merge theo thứ tự từ #12 trở đi.

## Đã xong (đã push, đã mở PR, chưa merge)

| Bước | Nhánh | PR | Nội dung |
|---|---|---|---|
| 1 | `feat/react-01-scaffold` | #12 | Khung Vite + React trong `frontend-react/`, kèm file plan |
| 2 | `feat/react-02-frontend-dir` | #13 | Backend: `FRONTEND_DIR` + `config.js` dự phòng |
| 3 | `feat/react-03-api-fetch` | #14 | `session.js`, `apiFetch` (401 thì về login) |
| 4 | `feat/react-04-logic` | #15 | Logic thuần: format, telemetry, badge |
| 5 | `feat/react-05-login` | #16 | HashRouter, guard, trang Login/Register |
| 6 | `feat/react-06-header` | #17 | Header, đăng xuất, badge thiết bị cập nhật mỗi 15 s |
| 7 | `feat/react-07-realtime` | #18 | Card realtime MQTT, ghi chú dữ liệu cũ |
| 8 | `feat/react-08-rules` | #19 | Tô màu ngưỡng, badge chế độ, card luật (admin) |
| 9 | `feat/react-09-control` | #20 | Card điều khiển (admin), xử lý 409/503 |
| 10 | `feat/react-10-history` | #21 | Biểu đồ lịch sử 1h/24h/7d, zoom |
| 11 | `feat/react-11-responsive` | #22 | Test responsive và không có dữ liệu giả (**đủ chức năng như bản cũ**) |
| 12 | `feat/react-12-toast` | #23 | Toast báo lỗi mạng và lỗi 5xx |
| 13 | `feat/react-13-csv` | #24 | Xuất CSV lịch sử |
| 14 | `feat/react-14-dark-mode` | #25 | Dark mode |
| 15 | `feat/react-15-device-events` | #26 | Panel lịch sử online/offline |
| 16 | `feat/react-16-dist` | #27 | Commit bản build `frontend-react/dist/` |
| 17 | `docs/react-17-deploy` | #28 | `docs/deploy.md` mục 10c (bật React trên EC2), README |
| 18 | `docs/react-18-handoff` | (PR cuối) | Cập nhật spec frontend, file này |

## Kết quả test

- `npm run test:react`: 169/169 pass (15 file).
- `npm test` ở root: 281/281 pass (lần chạy cuối ở bước 12; các bước sau chỉ sửa `frontend-react/` và tài liệu). Cần MongoDB local; trên máy này là container Docker `nosql-mongo`, phải mở Docker Desktop trước.
- Kiểm tra qua `Backend/app.js` với `FRONTEND_DIR=frontend-react/dist` (không DB/MQTT): `/` trả trang React (200), `/config.js` trả 200 từ thư mục dự phòng, file JS trả 200.

## Còn lại (chưa làm)

- **Kiểm tra tay trên trình duyệt**: chưa làm vì extension Chrome chưa kết nối. Chạy backend local với `FRONTEND_DIR=frontend-react/dist` (hoặc `npm --prefix frontend-react run dev`) và đi qua checklist "Kiểm tra cuối" trong plan: đăng nhập, số realtime, 1h/24h/7d, zoom, admin/user, toast, CSV mở bằng Excel, dark mode, màn 375px, console không lỗi. **Không thử điều khiển hay đổi luật trên server production.** `npm start` dùng `.env` thật, có thể nối DB/MQTT thật.
- **Báo Trí** về thay đổi backend ở PR #13 và cách bật bản React trên EC2 (mục 10c của `docs/deploy.md`), và thứ tự merge các PR.
- Nếu muốn dùng bản React khi bảo vệ: quay lại cảnh dashboard trong clip (clip cũ quay bằng giao diện cũ).
- Sau khi demo ổn có thể gỡ `Frontend/` (chưa làm, không cần trước 3/12).

## Lỗi và rủi ro đã biết

- `npm install` trong `frontend-react/` báo 8 lỗ hổng (audit). Chưa xem chi tiết, chưa sửa.
- Bundle JS khoảng 500 kB, Vite cảnh báo chunk lớn. Chưa tách code.
- Có 2 test cũ không port sang React: "thiếu thư viện CDN (Chart/MQTT)". Thư viện đã được bundle nên các test này không còn ý nghĩa.
- Sửa gì trong `frontend-react/src/` thì phải build lại và commit lại `dist/` trong cùng PR.
- Stderr khi chạy test có cảnh báo "future flag" của React Router. Không ảnh hưởng gì.
