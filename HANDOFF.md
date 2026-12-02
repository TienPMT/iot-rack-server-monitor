# HANDOFF: Chuyển frontend sang React (Tuấn)

Cập nhật: 2026-12-01 (bước 30). Kế hoạch đầy đủ: `docs/superpowers/plans/2026-11-26-frontend-react.md` (18 bước, mỗi bước 1 commit + 1 PR).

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
| 18 | `docs/react-18-handoff` | #29 | Cập nhật spec frontend, file này |
| 19 | `fix/react-19-audit` | #30 | Vá phụ thuộc theo `npm audit`, bật future flag React Router, build lại `dist/` |
| 20 | `test/react-20-e2e` | #32 | Kiểm tra E2E headless (Playwright 1.65.1) trên bản `dist/`, thay cho kiểm tra tay (làm riêng, không thuộc bước 21) |
| 21 | `feat/react-21-iot-ui` | #33 (base `fix/react-19-audit`) | Sửa zoom biểu đồ; giao diện "Bảng giờ tàu" (làm lại bằng skill impeccable), bảng sự kiện, cảnh báo, thống kê, toàn màn hình |
| 22 | `fix/react-22-auth-validation` | #35 (base `docs/react-23-licenses`) | Validate đăng nhập/đăng ký: khoá nút khi đang gửi, lỗi dưới từng ô, ô nhập lại mật khẩu, 429 hiện số phút theo `Retry-After` |
| 23 | `docs/react-23-licenses` | #34 (base `fix/react-19-audit`) | Bảng giấy phép thư viện trong `frontend-react/README.md` (+ `readme.test.js`) |
| 24 | `feat/react-24-latency-card` | #36 (base `feat/react-21-iot-ui`) | Gộp #34 và #35 vào bản thiết kế #33; thẻ "Độ trễ lệnh (24 giờ)" (p50/p95/lớn nhất/mất/số lệnh) |
| 25 | `feat/react-25-alerts` | #37 | Banner đỏ cho offline/mất dữ liệu/lỗi cảm biến, thông báo trình duyệt và bíp khi chuyển sang nguy hiểm |
| 26 | `feat/react-26-pwa` | #38 | PWA: manifest, icon, service worker chỉ cache `/assets` và `/icons` |
| 27 | `feat/react-27-chart-gaps` | #39 | Đường ngưỡng quạt/nguy hiểm trên biểu đồ, không nối qua chỗ mất dữ liệu (`spanGaps`) |
| 28 | `feat/react-28-polish` | #40 | Tiêu đề trang, giờ cập nhật số đo, spinner tải lịch sử, footer |
| 29 | `test/react-29-e2e-sync` | #41 (base `feat/react-28-polish`) | Gộp e2e #32 vào đỉnh chuỗi, cập nhật e2e theo giao diện mới |
| 30 | `feat/react-30-ui-refresh` | #42 (base `test/react-29-e2e-sync`) | Giao diện kiểu Grafana/Vercel (Inter), tách header và dải trạng thái, bỏ sticky bảng sự kiện, sửa trục thời gian realtime, e2e chart-axis và status-strip |

**Chỉ cần merge nhánh `feat/react-30-ui-refresh` (PR bước 30) vào master một lần, thay cho #41**: nhánh này là đỉnh chuỗi, chứa toàn bộ #12-#30, #32-#41. Không merge từng PR lẻ.

## Bước 21: zoom và giao diện IoT

> Phần giao diện "Bảng giờ tàu" dưới đây là lịch sử: bước 30 đã thay toàn bộ bằng giao diện Grafana/Vercel (xem mục Bước 30). Phần sửa zoom vẫn đúng.

- **Nguyên nhân lỗi zoom**: trục x là trục `category`, plugin zoom lưu vùng phóng to theo *chỉ số điểm*. Ở chế độ Realtime (mặc định) mỗi lần đo mới, bộ đệm 20 điểm dịch đi một ô, nên vùng vừa phóng to trôi mất sau vài giây, trông như zoom không ăn. Đã tái hiện bằng Chrome headless (Playwright đặt ngoài repo, MQTT và API giả lập trong trình duyệt): ở 1h/24h/7d zoom vẫn chạy, ở Realtime cửa sổ trôi theo dữ liệu.
- **Cách sửa**: trục x thành `linear` theo thời gian (ms), nhãn và tooltip định dạng giờ Việt Nam, mốc tròn (giây/phút/giờ/ngày). Giới hạn pan/zoom trong vùng dữ liệu (`'original'`), không zoom hẹp hơn 10 giây. Thêm nút **Đặt lại zoom** (chỉ bật sau khi zoom/kéo), nhấp đúp vẫn đặt lại. Đã kiểm tra trên bản build `dist/`: lăn chuột phóng to, kéo để di chuyển, nút đặt lại đều chạy.
- **Giao diện (làm lại bằng skill impeccable)**: bản đầu của bước 21 (nền navy, cyan, vòng gauge, sparkline) bị đánh giá là kiểu "dashboard AI" chung chung nên đã thay. Quy trình impeccable: ghi `PRODUCT.md` (người dùng: người vận hành và hội đồng chấm; 4 điểm phải nổi: tự động bảo vệ, rò nước, realtime MQTT, lịch sử/CSV; giữ Bootstrap, giống báo cáo, dùng tốt trên điện thoại), roll hướng thiết kế, Tuấn chọn **"Bảng giờ tàu"** trên trang chọn hướng. Hợp đồng thiết kế ở `.impeccable/surfaces/`, hệ thống ghi ở `DESIGN.md` và `.impeccable/design.json`.
- **Bảng giờ tàu (đã thay ở bước 30)**: bản bước 21 dùng biển tên xanh men, vạch vàng, chữ Barlow Condensed. Hiện không còn trong code. Vẫn giữ: mặc định **giao diện sáng** (đọc rõ trên màn chiếu), có giao diện tối.
- **Bảng sự kiện** (thay panel "Lịch sử kết nối thiết bị"; từ bước 30 là bảng sáng gọn với pill trạng thái): cột Giờ · Sự kiện · Trạng thái. Gồm sự kiện online/offline do máy chủ ghi (có thời lượng mất kết nối chính xác), cộng cảnh báo vừa bắt đầu và lệnh tay đã được máy chủ xác nhận (kèm cmd_id) **trong phiên này** (ghi rõ "Ghi trong phiên này"; tải lại trang thì mất, vì backend chưa có API lịch sử cảnh báo/lệnh). Không hiện trạng thái relay.
- **Bố cục** (bước 21, đã đổi ở bước 30: bảng sự kiện không còn sticky, có dải trạng thái riêng): 3 thẻ số đo và biểu đồ bên trái, bảng sự kiện bên phải; admin: cấu hình quy tắc và điều khiển ở dưới. Tiêu đề biểu đồ ghi mốc đầu → cuối đang hiển thị. Đã bỏ vòng gauge và sparkline.
- **Khác báo cáo**: báo cáo ghi biểu đồ nằm cuối trang (sau thẻ admin); bản này đặt biểu đồ ngay dưới 3 thẻ số đo theo bản phác đã chọn. Nếu cần giống báo cáo tuyệt đối thì chuyển `HistoryPanel` xuống dưới `adminPanels` trong `DashboardPage.jsx`.
- Không có số liệu điện năng/nguồn trong telemetry hiện tại nên **không** làm thẻ điện năng (không đổi backend, không bịa số).
- Ảnh chụp trong `docs/screenshots/react21-station-*.png` (desktop admin, desktop tối, điện thoại 390px có rò nước, đăng nhập) dùng **số liệu giả lập để chụp** (API và MQTT giả trong Playwright), không phải số đo thật của tủ rack.

## Bước 22-29: giao việc trước buổi bảo vệ 3/12

Kế hoạch: `docs/superpowers/plans/2026-12-01-giaoviec-tuan.md`. Đã làm xong và đã push cả 8 bước (xem bảng trên).

- **22**: kiểm tra form đăng nhập/đăng ký khớp backend (`Backend/utils/credentialValidator.js`), nút "Đang xử lý..." chặn bấm đúp, nhập lại mật khẩu (không gửi lên server), thông báo 429 theo `Retry-After`.
- **23**: bảng giấy phép thư viện.
- **24**: thẻ "Độ trễ lệnh" gọi `GET /api/metrics/latency?range=24h` mỗi 60 s, mọi role.
- **25**: cảnh báo đỏ cho offline, mất dữ liệu, lỗi cảm biến; thông báo trình duyệt và bíp khi chuyển sang nguy hiểm (chỉ khi tab đang mở, **không phải push từ server**); nút "Bật thông báo" ở header.
- **26**: PWA cài như ứng dụng. Service worker không cache `/api`, `config.js`, `index.html`, điều hướng.
- **27**: biểu đồ có đường ngưỡng và ngắt nét ở chỗ mất dữ liệu.
- **28**: tiêu đề trang, dòng "Cập nhật lúc ...", spinner tải lịch sử, footer có link mã nguồn.
- **29**: gộp nhánh e2e #32 vào đỉnh chuỗi (xung đột chỉ ở `HANDOFF.md`, đã giữ cả hai bên). Cập nhật e2e: mock `GET /api/metrics/latency` (trước đó trả 418), bảng sự kiện thay panel cũ. Thêm e2e: đăng ký nhập lại sai mật khẩu không gửi request, 429 `Retry-After: 120` hiện "2 phút", thẻ độ trễ rỗng, `/sw.js`, `/config.js` và `/manifest.webmanifest` trả 200, 375px có footer và form đăng ký không cuộn ngang. Không phải nới `consoleGuard`: không thấy log đăng ký SW hay cảnh báo autoplay AudioContext trong lần chạy.

## Bước 30: giao diện kiểu Grafana/Vercel

- **Vì sao**: phản hồi của Tuấn khi xem bản chạy: bảng sự kiện (sticky) đè lên thẻ độ trễ lệnh, màu chưa đẹp, header chật (tiêu đề, trạng thái thiết bị, MQTT, chế độ, lần cuối đều dồn vào một thanh). Tuấn chọn hướng canon "Grafana, Vercel / Linear" ngày 2026-12-01 (thay "Bảng giờ tàu").
- **Làm gì**:
  - Chữ **Inter** (tự host qua `@fontsource/inter`, 400/500/600/700, có tiếng Việt) thay Barlow. Bảng màu Grafana/Vercel: nền `#fafafa`, panel trắng viền `#e5e5e5` bo 8px, màu nhấn xanh `#2563eb`; giao diện tối theo Grafana (`#111217` / `#181b1f`). Token `--app-*` trong `frontend-react/src/styles/style.css` ghi đè biến Bootstrap.
  - Header gọn 56px (logo, tiêu đề, thông báo, đổi giao diện, đăng xuất). Trạng thái chuyển sang **dải trạng thái** `StatusStrip` (4 ô: Thiết bị, MQTT, Chế độ, Lần cuối nhận; 2x2 trên điện thoại). Giữ nguyên id `deviceBadge`, `mqttStatus`, `modeBadge`, `lastSeen`.
  - Ô số đo theo mức: viền đủ bốn cạnh và nền nhạt cùng màu, không vạch một bên. Bảng sự kiện thành bảng sáng với pill trạng thái, không còn sticky nên không đè thẻ độ trễ.
  - Biểu đồ: màu chuỗi kiểu Grafana (nhiệt độ cam `#ff9830`, độ ẩm xanh `#5794f2`), đường ngưỡng theo giao diện.
  - **Sửa gốc lỗi trục thời gian Realtime**: ở Realtime với 1-vài điểm, Chart.js đệm ±5% giá trị (hàng chục tỉ ms), mọi mốc trục làm tròn về `00:00:00`. Nay `afterDataLimits` ép cửa sổ tối thiểu 60 s kết thúc ở điểm mới nhất (xét khoảng dữ liệu thật, không xét `scale.min/max`), `bounds: 'data'`, mốc tròn theo giờ Việt Nam. Không ép khi người dùng đang zoom.
  - E2E mới: `chart-axis.spec.js` (nhãn trục realtime khác nhau, đúng giờ) và `status-strip.spec.js` (dải trạng thái, màn 375px). Cập nhật `dashboard.spec.js`.
- **Tài liệu**: `DESIGN.md` và `.impeccable/design.json` viết lại theo hệ thống đã build; hợp đồng bề mặt ở `.impeccable/surfaces/frontend-react-src-pages-dashboardpage-jsx.md`.
- Không đổi backend, không đổi API, không thêm số liệu. Không có thẻ điện năng, không hiện trạng thái relay.
- Ảnh chụp cũ `docs/screenshots/react21-station-*.png` là của giao diện "Bảng giờ tàu", **không còn đúng**; chưa chụp lại.

## Kết quả test

Bước 30 (nhánh `feat/react-30-ui-refresh`, Node v24.19.0, Windows):

- `npm run test:react`: 355/355 pass, 0 fail.
- `npm --prefix frontend-react run build` rồi `git diff --exit-code frontend-react/dist`: không có diff (exit 0).
- `npm --prefix frontend-react run test:e2e`: 18/18 pass trên Chromium headless (14 cũ + 4 mới).
- Số liệu `node --test "tests/frontend/*.test.js"` (114) và `npm test` (281) ở dưới là của bước 29; bước 30 không đụng backend hay `Frontend/`.

Bước 29 (nhánh `test/react-29-e2e-sync`, Node v24.19.0, Windows):

- `npm run test:react`: 328/328 pass (29 file), 0 fail.
- `node --test "tests/frontend/*.test.js"`: 114/114 pass, 0 fail.
- `npm test` (backend + frontend cũ): 281/281 pass, 0 fail (167 backend + 114 frontend cũ).
- `npm --prefix frontend-react run build` rồi `git diff --exit-code frontend-react/dist`: không có diff (exit 0).
- `npm --prefix frontend-react run test:e2e`: 14/14 pass trên Chromium headless (11 cũ + 3 mới).

- `npm run test:react`: 219/219 pass (21 file), sau khi làm lại giao diện bước 21 (thêm `board.test.js`; sửa có chủ ý `events.test.jsx`, `iot-ui.test.jsx`, `iot-theme.test.jsx`, `theme.test.jsx` (mặc định sáng), `insights.test.js` (bỏ gauge/sparkline)).
- `npm run test:react`: 214/214 pass (20 file), bản đầu bước 21 (173 cũ + 41 mới: `zoom.test.jsx`, `iot-theme.test.jsx`, `insights.test.js`, `iot-ui.test.jsx`). Test cũ sửa có chủ ý ở bước 21: `history.test.jsx` (nhãn trục x là thời gian ms, định dạng qua `ticks.callback`; `minRange` 10000), `theme.test.jsx` (mặc định tối).
- `npm run test:react`: 173/173 pass (16 file), sau bước 19.
- `npm test` ở root: 281/281 pass (lần chạy cuối ở bước 12; các bước sau chỉ sửa `frontend-react/` và tài liệu). Cần MongoDB local; trên máy này là container Docker `nosql-mongo`, phải mở Docker Desktop trước.
- Kiểm tra qua `Backend/app.js` với `FRONTEND_DIR=frontend-react/dist` (không DB/MQTT): `/` trả trang React (200), `/config.js` trả 200 từ thư mục dự phòng, file JS trả 200.
- `npm --prefix frontend-react run test:e2e` (bước 20): 11/11 pass trên Chromium headless. Không nằm trong `npm test` hay `test:react`. Lần đầu cần `npx --prefix frontend-react playwright install chromium`.
  - Cách chạy: `e2e/server.cjs` nạp `Backend/app.js` với `FRONTEND_DIR=frontend-react/dist`, `config.js` ghi vào thư mục temp ngoài repo (xoá khi tắt). Không gọi `connectDB`/`initMQTT`, biến môi trường chỉ là giá trị giả. Mọi `/api` bị chặn ở server (418) và được mock bằng `page.route` trong test, nên không cần MongoDB.
  - Đã kiểm: trang login hiện, login đúng vào dashboard và gửi `Bearer` token; login sai hiện thông báo; 401 từ API đưa về `#/login`; tiêu đề, badge thiết bị, badge chế độ, vai trò; card số liệu giữ `--` khi không có broker (app không crash, trạng thái MQTT báo lỗi); card số liệu hiện số và tô màu khi nhận telemetry từ broker MQTT giả (`page.routeWebSocket`); nút 1h/24h/7d đổi `active` và gọi đúng `range`; lỗi 500 hiện toast và thông báo; Xuất CSV tải file đúng tên, có BOM, header và 5 dòng; dark mode còn sau reload; admin thấy card luật và điều khiển, user thì không; màn 375px không cuộn ngang (login, dashboard, sau khi tải lịch sử); console không có lỗi.
  - Lỗi console được bỏ qua: chỉ `WebSocket connection to 'ws://127.0.0.1:9/mqtt' failed` (broker giả cố ý không tới được, Chrome báo `ERR_UNSAFE_PORT`). Riêng test login sai và token hết hạn bỏ qua `Failed to load resource ... status of 401`, test lỗi lịch sử bỏ qua `... status of 500`: đó là các response lỗi do test cố ý mock. Đã thử bỏ mẫu MQTT thì test fail, tức là bộ bắt lỗi console có tác dụng.
  - Không phát hiện lỗi app, không sửa `src/`, `dist/` giữ nguyên.

## Bước 31 (2/12): đổi tên cache PWA, chạy lại đủ bộ test

- `sw.js` dùng cache `rack-static-v2`; test `pwa.test.js` kiểm tra activate xoá cả `rack-static-v0` và `rack-static-v1`. `dist` build lại.
- Kết quả chạy trên nhánh này: `npm run test:react` 355 pass; `node --test "tests/frontend/*.test.js"` 114 pass; `npm test` 281 pass; `npm --prefix frontend-react run test:e2e` 18 pass. Không có test fail.

## Bước 32 (2/12): thử trên server thật, sửa dòng tóm tắt biểu đồ

- Thử bằng tài khoản user thật qua proxy local (chỉ xem, không gửi lệnh): đăng nhập, dải trạng thái, banner lỗi cảm biến, 4 khoảng thời gian, đường ngưỡng, khoảng trống 7 ngày, zoom và nhấp đúp, dark mode nhớ sau khi tải lại, footer, console không lỗi đều đạt.
- Lỗi tìm thấy: ở 24 giờ và 7 ngày dòng `#chartSpan` hiện "11:06 → 11:06" (thiếu ngày) và đếm cả hàng trống của khoảng mất dữ liệu. Sửa bằng `chartSpanText` trong `lib/history.js`: khoảng từ một ngày trở lên thì kèm ngày, chỉ đếm điểm có số đo. Test `tests/chart-span.test.js`.
- Kết quả: 359 react pass, 18 e2e pass, `dist` build lại.
- Quan sát trên thiết bị thật 2/12: DHT22 thỉnh thoảng báo lỗi cảm biến (banner đỏ hiện rồi tắt), cần kiểm tra dây cảm biến trước demo.

## Còn lại (chưa làm)

- **Những gì E2E không thay được**: MQTT thật (broker, tài khoản `rack_web`, ESP32 gửi số), backend thật với MongoDB (login thật, rate limit 429 sau 6 lần sai), EC2/Caddy/HTTPS, zoom bằng lăn chuột và nhấp đúp, mở CSV bằng Excel, trình duyệt khác Chromium. Nên xem nhanh một lần trên bản chạy thật trước khi demo. **Không thử điều khiển hay đổi luật trên server production.** `npm start` dùng `.env` thật, có thể nối DB/MQTT thật.
- **Báo Trí** về thay đổi backend ở PR #13 và cách bật bản React trên EC2 (mục 10c của `docs/deploy.md`), và thứ tự merge các PR.
- Nếu muốn dùng bản React khi bảo vệ: quay lại cảnh dashboard trong clip (clip cũ quay bằng giao diện cũ).
- Sau khi demo ổn có thể gỡ `Frontend/` (chưa làm, không cần trước 3/12).

## Lỗi và rủi ro đã biết

- PWA: cache service worker đã đổi sang `rack-static-v2` (bước 31); lần mở trang đầu sau khi deploy sẽ xoá cache `rack-static-v1` cũ nên icon mới hiện ra. Chưa thử trên điện thoại thật.
- **Cần thử trên thiết bị thật** (Tuấn): thông báo trình duyệt, bíp (cần một lần bấm để mở khoá âm thanh) và cài PWA chỉ chạy trên HTTPS hoặc localhost; test tự động chỉ giả lập `Notification`/`AudioContext`/service worker. Chưa thử trên điện thoại.
- Link "Mã nguồn" ở footer trỏ `https://github.com/TienPMT/iot-rack-server-monitor`; ngày 2/12 `gh repo view` báo repo PUBLIC nên người ngoài mở được.
- Trên Windows có `core.autocrlf=true`: `frontend-react/src/styles/style.css` ra CRLF ở working tree và `iot-theme.test.jsx` (so chuỗi có `
`) sẽ đỏ 2 test. Nội dung đã commit là LF nên không lỗi trên CI/EC2; ở máy Windows cần `sed -i 's/
$//'` file đó hoặc `core.autocrlf=input`.

- `npm audit` (đã xem và vá ở PR bước 19): đã nâng `react-router-dom` lên 6.30.6, `vite` lên 5.4.21, `vitest` lên 2.1.9. Vẫn còn 8 mục, vì muốn hết phải lên bản major (react-router 7, vite 8, vitest 5), rủi ro cao trước 3/12:
  - **Code chạy trên web** (`npm audit --omit=dev`): còn 2 mục moderate của react-router, gồm open redirect qua `<Link>`/`useNavigate` khi đường dẫn do người dùng nhập, và lỗi lúc hydrate SSR. App chỉ điều hướng tới đường dẫn cố định (`/`, `/login`) và không dùng SSR, nên không dính.
  - **Chỉ là công cụ dev/test, không có trong `dist/`**: `vite`/`esbuild` (dev server), `vitest`/`tinypool`/`@vitest/mocker` (bộ chạy test). Chỉ ảnh hưởng máy lập trình khi chạy `vite dev` hoặc test. Không mở dev server ra mạng ngoài (không dùng `--host`).
- Bước 21: thỉnh thoảng một test có `waitFor` bị chậm khi máy bận (lần chạy đầu sau `npm ci`, gặp cả trước khi sửa), chạy lại thì pass. Chưa đụng tới timeout.
- Bước 21: thống kê thấp nhất/cao nhất/trung bình tính trên cả khoảng đã tải (1h/24h/7d hoặc 20 điểm realtime), không theo vùng đang zoom. Khi đang zoom ở Realtime, điểm mới nằm ngoài khung bên phải; bấm "Đặt lại zoom" để theo dõi tiếp.
- Bước 21: đổi giao diện sáng/tối sẽ đặt lại zoom (options biểu đồ được tạo mới).
- Bước 21: font Bootstrap Icons thêm khoảng 130 kB (woff2) vào `dist/`; từ bước 30 font là Inter (woff2 + woff, mọi bộ chữ, các file nhỏ); trình duyệt chỉ tải bộ chữ cần. CSS 325 kB (gzip 48 kB), JS 727 kB (gzip 232 kB).
- Bước 21: biểu đồ Realtime khi mới có 1 điểm hiện các mốc trục x trùng nhau (00:00:00). **Đã sửa ở bước 30** (cửa sổ tối thiểu 60 s, có e2e `chart-axis.spec.js`).
- Bundle JS 727 kB (gzip 231 kB) sau bước 21 (trước là 717 kB), Vite cảnh báo chunk lớn hơn 500 kB. Chưa tách code. Đây là cảnh báo, không phải lỗi.
- Build in cảnh báo `<script src="config.js"> can't be bundled without type="module"`. Đây là chủ ý: `config.js` phải nạp lúc chạy, không được bundle.
- Có 2 test cũ không port sang React: "thiếu thư viện CDN (Chart/MQTT)". Thư viện đã được bundle nên các test này không còn ý nghĩa.
- Sửa gì trong `frontend-react/src/` thì phải build lại và commit lại `dist/` trong cùng PR.
- Cảnh báo "future flag" của React Router đã hết từ bước 19 (bật `v7_startTransition`, `v7_relativeSplatPath`). Sau bước 19 test không còn in cảnh báo nào.
