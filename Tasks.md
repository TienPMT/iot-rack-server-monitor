# KẾ HOẠCH PHÁT TRIỂN PHẦN MỀM & BẢO MẬT

**Dự án:** iot-rack-server-monitor
**Mục tiêu:** Hoàn thiện Lớp 3, 4, 5, 6 theo chuẩn kiến trúc MVC
**LƯU Ý quản lý GitHub:** phải chia nhỏ công việc để `commit` code liên tục.
**Github:** https://github.com/TienPMT/iot-rack-server-monitor
---

## 1. Backend & Database (Phan Thanh Trí)

**Mục tiêu:** Xây dựng hệ thống, xử lý luồng dữ liệu, tự động hóa và bảo mật API.

**Nhiệm vụ chi tiết:**

- **Thiết lập MVC & MongoDB:** Tổ chức code Node.js theo cấu trúc `models`, `controllers`, `routes`, `services`. Khởi tạo 3 bảng MongoDB: `Users`, `SensorData`, `RuleConfigs`.
- **Xác thực JWT (Auth):** Viết API `/api/login` và `/api/register`. Mật khẩu phải được băm (bcrypt) trước khi lưu. Thiết lập middleware để phân quyền Admin/User.
- **Tiến trình MQTT Subscriber:** Viết service lắng nghe topic `rack01/telemetry`. Khi có dữ liệu, ghi ngay vào MongoDB để đảm bảo yêu cầu lưu trữ chuỗi thời gian 7 ngày.
- **Bộ não Rule Engine:** Viết logic phân tích dữ liệu tự động. Nếu nhiệt độ > ngưỡng (cấu hình trong DB) hoặc ngập nước, tự động `publish` lệnh bật quạt/còi xuống topic `rack01/control`.
- **Tài liệu hóa API:** Dùng Swagger hoặc xuất Postman Collection cho các API đã viết. *(Cập nhật 15/11: Postman chuyển cho Nam, xem mục 4.)*

**Cách test không cần phần cứng:**

- Dùng **Postman** để test các API Login/History.
- Dùng **MQTT Explorer** đóng vai ESP32: Tự gõ một chuỗi JSON (vd: `{"temperature": 36, "water_leak": true}`) và publish lên topic `rack01/telemetry` để xem Backend có tự động chép vào DB và nhả lệnh bật quạt ra không.

---

## 2. Frontend UI/UX (Phạm Anh Tuấn)

**Mục tiêu:** Nâng cấp Web Dashboard thành một ứng dụng quản trị, hiển thị Realtime và Responsive.

**Nhiệm vụ chi tiết:**

- **Nâng cấp Công nghệ (Tùy chọn):** Chuyển sang React.js/Tailwind CSS để giao diện hiện đại hơn.
- **Tích hợp Luồng Đăng nhập:** Hoàn thiện trang Login. Code logic lưu Token JWT vào bộ nhớ trình duyệt và đính kèm Token này vào Header mỗi khi gọi API Backend.
- **Hiển thị Realtime:** Kết nối trực tiếp vào EMQX Cloud (đã đổi từ HiveMQ) bằng thư viện `MQTT.js` (hoặc WebSocket). Giao diện bắt buộc phải tự nhảy số khi có dữ liệu mà **không được bấm F5 tải lại trang**.
- **Biểu đồ Lịch sử:** Tối ưu hóa Chart.js. Thêm tính năng cho phép người dùng chọn xem lịch sử theo các mốc thời gian (vd: 1 giờ, 24 giờ, 7 ngày) bằng cách gọi API `/api/history` từ Backend.
- **Responsive:** Mở DevTools trên trình duyệt, kiểm tra giao diện trên màn hình iPhone/Android để đảm bảo các thẻ và biểu đồ không bị vỡ bố cục.

**Cách test không cần phần cứng:**

- Mở **MQTT Explorer**, tự publish các chỉ số nhiệt độ ngẫu nhiên lên EMQX Cloud (đã đổi từ HiveMQ). Web Dashboard của bạn phải lập tức nhấp nhô biểu đồ.

---

## 3. An toàn, Bảo mật & Quản lý (Thiều Quốc Nam)

**Mục tiêu:** Càn quét điểm số của Chương An toàn & Bảo mật (Lớp 6).

**Nhiệm vụ chi tiết:**

- **Mô hình hóa mối đe dọa (Threat Modeling):** Lập file Word, liệt kê ít nhất 05 kịch bản tấn công (vd: Hack mật khẩu Wi-Fi, bắt trộm gói tin MQTT, giả mạo lệnh tắt quạt, tấn công từ chối dịch vụ DDoS vào Backend) và ghi rõ giải pháp phòng chống của nhóm.
- **Thực nghiệm Wireshark (Bằng chứng thép):** Cài đặt Wireshark. Mở MQTT Explorer kết nối bằng cổng 1883 (không mã hóa) để bắt gói tin thấy rõ mật khẩu. Sau đó đổi sang cổng 8883 (TLS), bắt lại gói tin để chứng minh dữ liệu đã biến thành các ký tự vô nghĩa. Chụp ảnh màn hình đưa vào báo cáo.
- **Kịch bản kiểm thử (Test Cases):** Soạn sẵn một bảng Excel các tình huống cần test (vd: Mất Wi-Fi, Nhiệt độ vượt 45 độ, Nhập sai mật khẩu 5 lần: backend khoá đăng nhập sau 5 lần sai trong 15 phút, trả mã 429).

**Cách test không cần phần cứng:**

- Việc bắt gói tin Wireshark hoàn toàn có thể thực hiện trên máy tính khi dùng MQTT Explorer giao tiếp với đám mây.

---

## 4. Bảng task cuối (chốt 16/11/2026, đối chiếu đủ barem đề `DE-BAI-BTL-IoT`)

**Nhóm trưởng, biên tập báo cáo:** Phan Thanh Trí. Hạn bảo vệ xấu nhất: **26/11** (hoặc 3/12).
**Nguyên tắc:** phần nào ai làm (theo commit) thì người đó viết Word phần đó. Mỗi người phải giải thích được code mình khai khi vấn đáp.

### Mốc thời gian chung

- **16/11:** Trí deploy lại server, nạp firmware, cho mạch chạy 24/7 bằng củ sạc 5 V (ESP32 + DHT22 + cảm biến mưa + relay).
- **16/11 → 23/11: KHÔNG ĐỤNG VÀO MẠCH** để có đủ 7 ngày dữ liệu liên tục và ≥48 giờ không can thiệp. Mọi người làm online song song.
- **Trong 7 ngày đó cũng không đụng vào hệ thống thật:** không chuyển `mode` sang `manual`, không bấm điều khiển, không đổi ngưỡng luật trên server. Ở chế độ `auto`, `POST /api/control` trả 409 là bình thường (thử được giao diện mà không tác động thiết bị). Thử điều khiển thật và đo độ trễ để sau 23/11.
- **23/11 – Ngày phần cứng (cả nhóm):** dán mạch vào hộp, hiệu chuẩn, Nam test rút mạng/rút nguồn, chụp ảnh, quay các cảnh clip.
- **24/11:** quay cảnh liền mạch thiết bị + dashboard, hoàn tất Word. **25/11:** ghép báo cáo, slide, tập thuyết trình.

Cột "Cần mạch": ✔ = phải làm ở chỗ có phần cứng; còn lại làm online được.

### Trí (Backend, deploy, firmware chịu lỗi, nhóm trưởng)

| # | Việc | Hạn | Cần mạch |
|---|---|---|---|
| 1 | Backend: config env, bảo mật auth + giới hạn đăng nhập, 4 luật cấu hình được + auto/manual, đo độ trễ, trạng thái thiết bị | ✅ Xong | |
| 2 | Deploy lại server, nạp firmware (chịu lỗi + hệ số hiệu chuẩn = 0), tự thử nhanh rút router/rút nguồn, chạy 24/7 | 16/11 | ✔ |
| 2a | Tạo tài khoản admin + 1 user thường trên server (`npm run create-admin`), kiểm trên Atlas không còn tài khoản admin lạ (lỗi tự đăng ký admin trước 15/11), gửi tài khoản cho Tuấn, Nam qua tin nhắn riêng | 16/11 | |
| 2b | Merge nhánh `feat/be-fe-hardening` vào `master` sau khi deploy chạy ổn (xem mục Quy trình Git) | 17/11 | |
| 2c | Tư liệu cho Word ch2–4: `docs/bao-cao/tu-lieu-tri.md` | ✅ Xong (`427b9c0`) | |
| 3 | Backend T2: kiểm tra hợp lệ telemetry + TTL 90 ngày | ✅ Xong (`4c160c8`) | |
| 4 | Backend T1 `GET /api/history?range=1h\|24h\|7d`, T3 `POST /api/control` (chỉ admin) | ✅ Xong (`207be63`, `58dc04f`, `3376a50`) | |
| 5 | Thưởng: LICENSE + README tái lập được (+2), mô tả dataset `data/README.md` (+2) | ✅ Xong (`4f9fa24`) | |
| 6 | Ngày phần cứng: hiệu chuẩn DHT22 + cảm biến mưa, nạp hệ số (`docs/hieu-chuan-cam-bien.md`) | 23/11 | ✔ |
| 7 | Word: Ch2 (MQTT/TLS/QoS/LWT, REST/JWT, lý do chọn EMQX + AWS), Ch3 (yêu cầu, sơ đồ khối, luồng dữ liệu, ERD + chiến lược lưu trữ, thiết kế API, bảng topic) | 23/11 | |
| 8 | Word: Ch4 (backend, firmware chịu lỗi, deploy, hiệu chuẩn, lỗi đã gặp), Ch6 (phân tích số đo, so với mục tiêu), Ch7 (kết luận, hạn chế, thương mại hoá) | 24/11 | |
| 9 | Biên tập: ghép báo cáo theo mẫu, trích dẫn đủ, xuất PDF, duyệt slide | 25/11 | |

### Tiến (Phần cứng, base project, chương 1)

| # | Việc | Hạn | Cần mạch |
|---|---|---|---|
| 1 | Gửi số đo đã có: điện áp ra LM2596, dòng điện lúc relay tắt / bật (kèm ảnh lúc đo nếu có) | 17/11 | |
| 2 | BOM: nơi mua, đơn giá, so giá ≥2 nơi, ảnh linh kiện thật, hoá đơn hoặc ảnh chụp đơn hàng, tổng ≤ 1.000.000đ | 21/11 | |
| 3 | **Ch1:** ai gặp vấn đề ở VN, thiệt hại quy ra tiền, ≥2 nguồn số liệu có năm, phỏng vấn 3–5 người (ghi nguyên văn), so sánh ≥2 sản phẩm đang bán kèm giá (chụp màn hình), giá thành 100 bộ, **mục tiêu đo được** của hệ thống | 22/11 | |
| 4 | Thưởng: pitch deck (giá thành, giá bán, điểm hoà vốn) (+3) | 23/11 | |
| 5 | Ngày phần cứng: dán/bắt vít mạch vào hộp carton, đi dây gọn, cảm biến để ngoài hộp, kiểm LM2596 có nóng không (nóng thì khoét lỗ thoáng), chụp ảnh mạch hoàn chỉnh | 23/11 | ✔ |
| 6 | Hàn hoặc bấm cos dây IN+/IN− ở LM2596 (bộ 12 V + quạt + đèn/còi chỉ cắm lúc demo) | 24/11 | ✔ |
| 7 | Word: Ch2 (datasheet linh kiện, lý do chọn), Ch3 (sơ đồ nguyên lý), Ch4 (lắp ráp có ảnh, firmware gốc, kiến trúc base), số đo điện cho Ch6, BOM ở phụ lục | 24/11 | |

### Tuấn (Frontend, làm online toàn bộ)

| # | Việc | Hạn |
|---|---|---|
| 1 | **Ưu tiên 1, T4:** xoá `generateFakeData`, `setInterval` gọi nó, `toggleDevice`, chữ "Mock data" (đề: dữ liệu gán cứng trong clip = 0 điểm cả nhóm). Badge online/offline lấy từ `GET /api/device/status`. Ghim phiên bản CDN. Chuyển cấu hình MQTT (host, user, mật khẩu `rack_web`) ra `Frontend/config.js` **không commit** (thêm vào `.gitignore`, kèm `Frontend/config.example.js` giá trị giả); Trí gửi mật khẩu riêng | **18/11** |
| 2 | U6: card cấu hình luật chỉ hiện với admin (3 ngưỡng, 4 công tắc, auto/manual), lưu bằng `PUT /api/rules`; ngưỡng tô đỏ lấy từ `GET /api/rules` | 20/11 |
| 3 | U4: `Frontend/api.js` (`apiFetch` gắn Bearer token, gặp 401 thì về login), chặn trang khi chưa đăng nhập, nút đăng xuất, báo lỗi 429 dễ hiểu | 20/11 |
| 4 | Giao diện T1: nút Realtime / 1h / 24h / 7d gọi `/api/history?range=`, giờ Việt Nam. Giao diện T3: nút bật/tắt quạt, còi gọi `POST /api/control`, hiện chế độ auto/manual (trước 23/11 chỉ thử được 409 vì đang `auto`; bấm thật vào 23–24/11) | 21/11 |
| 5 | Responsive: kiểm trên điện thoại, chụp ảnh | 22/11 |
| 6 | Word: Ch2 (WebSocket, MQTT over WSS), Ch3 (thiết kế giao diện), Ch4 (frontend) | 23/11 |

### Nam (Bảo mật, kiểm thử, quản lý)

| # | Việc | Hạn | Cần mạch |
|---|---|---|---|
| 1 | Wireshark: broker của nhóm (EMQX Serverless) chỉ mở cổng TLS nên **không có 1883**. Ảnh 1: kết nối MQTT Explorer tới broker công khai `broker.emqx.io:1883` với user/pass **giả** + topic thử, thấy chữ thường. Ảnh 2: kết nối broker của nhóm cổng 8883, chỉ thấy dữ liệu mã hoá. Không dùng mật khẩu thật ở ảnh 1 | 19/11 | |
| 2 | N1: ảnh bằng chứng (đăng ký gửi `role: admin` vẫn ra `user`; sai mật khẩu 6 lần nhận 429; thiếu/sai token nhận 401; user gọi `PUT /api/rules` nhận 403) | 21/11 | |
| 3 | N2: Postman collection `docs/api/rack-monitor.postman_collection.json` (biến `{{baseUrl}}`, `{{token}}`, mỗi request có test mã HTTP) | 21/11 | |
| 4 | Threat model ≥5 mối đe doạ, mỗi mục có biện pháp; ≥3 biện pháp đã cài đặt thật + bằng chứng | 21/11 | |
| 5 | Đo độ trễ và tỉ lệ mất gói **sau 7 ngày dữ liệu**: chuyển `mode` sang `manual`, gửi ≥30 lệnh qua `POST /api/control` **bật/tắt xen kẽ** (lệnh trùng không được gửi lại), đọc `GET /api/metrics/latency`, ghi bảng số liệu (`docs/latency.md`). **Đo xong chuyển lại `auto`** | 24/11 | |
| 6 | Excel test case: sai mật khẩu 5 lần, mất Wi-Fi, mất nguồn, quá nhiệt 45 °C, rò nước, cảm biến lỗi… | 22/11 | |
| 7 | Ngày phần cứng: N3 rút router 60 s, rút nguồn rồi cắm lại, ghi kết quả (`docs/fault-tolerance.md`) | 23/11 | ✔ |
| 8 | Word: Ch5 trọn chương (threat model, biện pháp, thử nghiệm tấn công), Ch6 (bảng test case + kết quả đo) | 24/11 | |
| 9 | Slide 15–20 trang (Trí duyệt nội dung) | 24/11 | |
| 10 | Quản lý: bảng công việc, biên bản họp, nhật ký công việc theo tuần, commit vào `docs/meetings/` | Liên tục | |

### Cả nhóm

| Việc | Hạn |
|---|---|
| Kịch bản clip viết trước khi quay | 22/11 |
| Ngày phần cứng: quay cảnh toàn cảnh mạch thật (thấy rõ dây, linh kiện) và các tình huống bất thường: mất mạng, cảm biến lỗi, nhập sai mật khẩu | 23/11 |
| Cảnh quay liền không cắt thấy cả thiết bị và dashboard (cắm bộ 12 V để thấy quạt/đèn; chỉ nung nhẹ ≤ 60 °C hoặc nhỏ nước, không rút điện); ≥2 người xuất hiện, tay thao tác trong khung hình; 5–10 phút, 720p ngang, có thuyết minh | 24/11 |
| Đăng clip YouTube (unlisted) hoặc Drive, dán link vào bìa báo cáo và README | 24/11 |
| Tập thuyết trình ≥2 lần bấm giờ 15 phút. Dự phòng: pin sạc, phát Wi-Fi từ điện thoại, clip để chiếu thay | 25/11 |
| Phụ lục khai việc dùng AI (mỗi người khai phần mình), phiếu đánh giá chéo nộp kín | 26/11 |
| **Commit đều, nhỏ, thường xuyên; mỗi người tự commit phần mình** (30% hệ số cá nhân dựa vào Git, bảng công việc, biên bản họp) | Liên tục |

### Quy trình Git (chốt 16/11)

- Sau khi Trí deploy xong, nhánh `feat/be-fe-hardening` được merge vào `master`.
- Mỗi người tạo nhánh riêng từ `master` (`feat/<việc>` hoặc `docs/<việc>`), commit nhỏ, push và mở Pull Request; Trí review rồi merge.
- Tiến (chủ repo) thêm Tuấn, Nam làm collaborator nếu chưa có quyền push.
- **Không commit mật khẩu** (Wi-Fi, MQTT, JWT, tài khoản admin). Mật khẩu chỉ gửi qua tin nhắn riêng.

### Còn thiếu cần lấy

- `TEMPLATE-BAO-CAO.docx` (mẫu báo cáo bắt buộc) và `RUBRIC-CHAM-DIEM.xlsx` (slide 30 có nhắc, repo chưa có).
