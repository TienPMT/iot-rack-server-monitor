# Hệ thống giám sát an toàn Tủ Rack Server - IoT Rack Server Monitor

Dự án giám sát vi khí hậu (nhiệt độ, độ ẩm, rò rỉ nước) và điều khiển cơ cấu chấp hành tự động cho hạ tầng mạng công nghiệp. Hệ thống được phát triển theo kiến trúc IoT 6 lớp, sử dụng giao thức MQTT mã hóa TLS và kiến trúc phần mềm MVC.

## Cấu trúc thư mục (MVC)

* **`Backend/`**: Chứa toàn bộ mã nguồn máy chủ Node.js.
  * `config/`: Các file cấu hình kết nối (MongoDB, MQTT Broker).
  * `controllers/`: Xử lý logic của các API (Ví dụ: `authController.js` xử lý JWT, `dataController.js` xử lý truy xuất lịch sử).
  * `middlewares/`: Bộ lọc bảo vệ API (Kiểm tra Token JWT, phân quyền Admin/User).
  * `models/`: Định nghĩa lược đồ cơ sở dữ liệu MongoDB (Lưu trữ người dùng, dữ liệu cảm biến, cấu hình luật).
  * `routes/`: Bản đồ định tuyến các điểm cuối REST API.
  * `services/`: Các tiến trình chạy ngầm (MQTT Subscriber, Rule Engine tự động hóa).
  * `server.js`: Điểm khởi chạy của máy chủ Express.
* **`Frontend/`**: Giao diện Web Dashboard (HTML/CSS/JS thuần).
  * `index.html`: Màn hình giám sát realtime và biểu đồ lịch sử.
  * `login.html`: Giao diện đăng nhập và đăng ký.
  * `app.js`: Logic xử lý giao diện, gọi API và lắng nghe WebSocket/MQTT.
  * `style.css`: File định dạng giao diện tùy chỉnh.
* **`frontend-react/`**: Giao diện Web Dashboard bản React (Vite + React 18 + Bootstrap 5), chạy song song với `Frontend/`; bản build nằm ở `frontend-react/dist/`.

## Yêu cầu hệ thống và Công nghệ

### 1. Nền tảng Backend (Lớp 3 & Lớp 4)
* **Node.js**: tối thiểu **20.19** để chạy backend (Mongoose 9 yêu cầu `node >=20.19.0`, Express 5 yêu cầu `>= 18`); chạy `npm test` cần Node `^22.22.2`, `^24.15.0` hoặc `>=26` (jsdom 31). Khuyến nghị Node 24 LTS.
* **Cơ sở dữ liệu**: MongoDB (Cục bộ hoặc MongoDB Atlas).
* **Thư viện cốt lõi**:
  * `express`: Xây dựng REST API.
  * `mongoose`: Tương tác với MongoDB.
  * `mqtt`: Kết nối và xử lý bản tin từ HiveMQ/EMQX Cloud.
  * `jsonwebtoken` & `bcryptjs`: Xác thực, cấp phát Token và băm mật khẩu bảo mật.
  * `cors`: Xử lý chính sách bảo mật trình duyệt.
  * `dotenv`: Nạp biến môi trường từ file `.env`.

### 2. Nền tảng Frontend (Lớp 5)
* HTML5, CSS3, JavaScript ES6.
* **Bootstrap 5**: Hỗ trợ thiết kế giao diện dạng lưới, tương thích thiết bị di động (Responsive).
* **Chart.js**: Vẽ biểu đồ chuỗi thời gian cho nhiệt độ và độ ẩm (kèm `chartjs-plugin-zoom` + `hammerjs` để phóng to, kéo biểu đồ).
* **MQTT.js** (bản trình duyệt): nhận dữ liệu realtime qua WebSocket TLS.

## Hướng dẫn cài đặt và khởi chạy

**Bước 1: Cài đặt thư viện**
Mở Terminal, di chuyển vào thư mục dự án và cài đúng các phiên bản đã khóa trong `package-lock.json`:
```bash
npm ci
```

**Bước 2: Cấu hình môi trường**
Tạo file `.env` tại thư mục gốc và khai báo các thông số sau (không commit file này):
```text
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/rack_server_monitor
JWT_SECRET=your_jwt_secret_key_here
MQTT_URL=mqtts://your_broker_url_here:8883
MQTT_USER=your_username
MQTT_PASS=your_password
```
Năm biến `MONGO_URI`, `JWT_SECRET`, `MQTT_URL`, `MQTT_USER`, `MQTT_PASS` là bắt buộc (`Backend/config/loadConfig.js` báo lỗi nêu tên biến thiếu); `PORT` mặc định 3000. Có thể chép mẫu: `cp .env.example .env`.

**Bước 3: Khởi động hệ thống**
Khởi chạy máy chủ Backend:
```bash
npm start
```
Sau khi Terminal báo kết nối MongoDB và MQTT thành công, mở `http://localhost:3000/login.html` (backend phục vụ thư mục `Frontend/`; không mở trực tiếp file HTML vì trang gọi API theo đường dẫn tương đối `/api`).

### Frontend React

```bash
npm --prefix frontend-react install
npm --prefix frontend-react run dev
npm run test:react
npm --prefix frontend-react run build
```

- `npm --prefix frontend-react run dev`: Vite proxy `/api` và `/config.js` tới backend ở cổng 3000; mở `http://localhost:5173/#/login`.
- `npm run test:react`: chạy test (Vitest).
- `npm --prefix frontend-react run build` rồi commit `frontend-react/dist/` (server không có bước build).
- Chạy backend phục vụ bản React: đặt `FRONTEND_DIR=frontend-react/dist` trong `.env`.

## Kiến trúc

```mermaid
flowchart LR
    ESP[ESP32 + DHT22 + cảm biến nước] -- "MQTT/TLS rack01/telemetry" --> EMQX[EMQX Cloud]
    EMQX --> BE[Backend Node.js]
    BE --> DB[(MongoDB)]
    BE -- "rack01/control (fan/alarm/power)" --> EMQX
    EMQX --> ESP
    EMQX -- "WebSocket TLS (dữ liệu realtime)" --> WEB[Dashboard]
    WEB -- "REST /api (JWT)" --> BE
```

Cứ 5 giây ESP32 gửi `{temperature, humidity, water_leak}`; backend lưu vào MongoDB, chạy rule engine rồi gửi lệnh điều khiển về cho ESP32. Trạng thái thiết bị nằm ở topic `rack01/status` (LWT `online`/`offline`).

Khi DHT22 lỗi hoặc treo, ESP32 vẫn gửi gói chỉ có nước: `{"water_leak": bool, "sensor_error": "dht22"}`. Backend lưu gói này với nhiệt độ và độ ẩm là `null`, vẫn bật còi khi có rò nước, và giữ nguyên lệnh quạt/nguồn đã gửi trước đó vì không biết nhiệt độ (quạt đang chạy không bị tắt). Dashboard hiện "Lỗi cảm biến". Sau 6 lần lỗi liên tiếp (khoảng 30 giây) ESP32 khởi tạo lại DHT22, sau 5 phút lỗi liên tục thì tự khởi động lại.
Tự khởi động lại tối đa 3 lần liên tiếp (`DHT_MAX_AUTO_RESTARTS`), sau đó chỉ khởi tạo lại cảm biến. `ESP.restart()` là soft reset, không cắt nguồn DHT22 (cảm biến lấy điện từ ray 3V3), nên không tương đương rút điện.

## Chạy lại từ đầu

Cần: Git, Node.js 24 LTS (tối thiểu 20.19 cho backend; xem mục yêu cầu), Docker (để chạy MongoDB), một broker MQTT/TLS (dự án dùng EMQX Cloud).

1. Lấy mã nguồn: `git clone https://github.com/TienPMT/iot-rack-server-monitor.git && cd iot-rack-server-monitor`.
2. Cài thư viện đúng phiên bản đã khóa: `npm ci` (dùng `package-lock.json`).
3. Sao chép cấu hình: `cp .env.example .env`, rồi điền giá trị thật (không commit `.env`).
4. Chạy MongoDB cục bộ bằng Docker: `docker run -d --name rack-mongo -p 27017:27017 mongo:7` (đặt `MONGO_URI=mongodb://127.0.0.1:27017/rack_server_monitor`).
5. Chạy kiểm thử: `npm test` (test API cần MongoDB ở cổng 27017 của bước 4).
6. Cấu hình MQTT cho dashboard: `cp Frontend/config.example.js Frontend/config.js`, điền tài khoản chỉ đọc (xem mục Bảo mật).
7. Chạy backend: `npm start` (cổng theo `PORT`, mặc định 3000).
8. Mở `http://localhost:3000/login.html`.
9. Tạo tài khoản admin: `ADMIN_USERNAME=<tên> ADMIN_PASSWORD=<mật khẩu> npm run create-admin`.

## Nạp firmware

1. Mở `esp32/esp32.ino` bằng Arduino IDE, chọn board **ESP32 Dev Module**, tốc độ Serial 115200.
2. Cài core và thư viện (Boards Manager / Library Manager). Phiên bản đã biên dịch thử thành công:

   | Thành phần | Phiên bản |
   |---|---|
   | Core `esp32` (Espressif) | 3.3.12 |
   | PubSubClient | 2.8 |
   | ArduinoJson | 6.21.6 (sketch dùng API v6, không dùng v7) |
   | DHT sensor library | 1.4.7 |
   | Adafruit Unified Sensor | 1.1.15 |

3. Tạo file bí mật: chép `esp32/secrets.example.h` thành `esp32/secrets.h` (cùng thư mục với `esp32.ino`), điền SSID/mật khẩu Wi-Fi và địa chỉ, tài khoản broker. `secrets.h` đã nằm trong `.gitignore`; thiếu file này sketch sẽ không biên dịch. ESP32 chỉ kết nối được Wi-Fi 2.4 GHz.
   Biên dịch bằng dòng lệnh (tùy chọn): `arduino-cli compile -b esp32:esp32:esp32 esp32`.
4. Rút nguồn 12 V trước khi cắm USB để nạp (xem `docs/huong-dan-phan-cung.md`).

## API

| Method | Đường dẫn | Xác thực | Mục đích |
|---|---|---|---|
| POST | `/api/register` | không | Đăng ký tài khoản quyền `user`, ở trạng thái chờ admin duyệt (chưa đăng nhập được) |
| POST | `/api/login` | không (có giới hạn số lần thử) | Đăng nhập, nhận JWT |
| GET | `/api/health` | không | Kiểm tra trạng thái backend |
| GET | `/api/history` | JWT | Lịch sử cảm biến (lọc theo khoảng thời gian) |
| GET | `/api/rules` | JWT | Xem ngưỡng của rule engine |
| PUT | `/api/rules` | JWT + admin | Cập nhật ngưỡng |
| POST | `/api/control` | JWT + admin | Điều khiển thủ công thiết bị |
| GET | `/api/metrics/latency` | JWT | Số đo độ trễ |
| GET | `/api/control/last` | JWT | Lệnh điều khiển gần nhất đã gửi (tự động hoặc thủ công), kèm trạng thái xác nhận |
| GET | `/api/control/history` | JWT + admin | Lịch sử lệnh điều khiển, phân trang |
| GET | `/api/users` | JWT + admin | Danh sách tài khoản, phân trang |
| POST | `/api/users` | JWT + admin | Admin tạo tài khoản (hoạt động ngay) |
| PATCH | `/api/users/:id` | JWT + admin | Duyệt, khóa, mở khóa, đổi quyền tài khoản |
| GET | `/api/audit` | JWT + admin | Nhật ký thao tác: đăng ký, đổi luật, lệnh tay, tạo và sửa tài khoản |
| GET | `/api/device/status` | JWT | Trạng thái online/offline của thiết bị, kèm `last_telemetry_at`, `telemetry_stale` (quá 120 s không có telemetry), `sensor_error` (`dht22` hoặc `null`) |

Đặc tả đầy đủ (body, mã lỗi, bảo mật) nằm ở `docs/api/openapi.json` (OpenAPI 3.0.3), được test `Backend/tests/openapi.test.js` đối chiếu với router. Xem bằng cách import file vào Postman (Import > File) hoặc dán nội dung vào https://editor.swagger.io. Hướng dẫn làm bộ test Postman: `docs/api/HUONG-DAN-POSTMAN.md`.

## Dữ liệu

Bộ dữ liệu cảm biến thu thập thật được mô tả tại [`data/README.md`](data/README.md).

## Clip demo

Link: https://www.youtube.com/watch?v=EjwuB5dOCS0

## Giấy phép

Mã nguồn của dự án theo giấy phép MIT, xem file [`LICENSE`](LICENSE). Thư viện bên thứ ba chính (giữ giấy phép riêng của từng thư viện):

| Thành phần | Thư viện | Phiên bản | Giấy phép |
|---|---|---|---|
| Backend | express | 5.3.0 | MIT |
| Backend | mongoose | 9.13.1 | MIT |
| Backend | mqtt | 5.17.0 | MIT |
| Backend | jsonwebtoken | 9.0.3 | MIT |
| Backend | cors | 2.8.6 | MIT |
| Backend | bcryptjs | 3.0.3 | BSD-3-Clause |
| Backend | dotenv | 18.0.10 | BSD-2-Clause |
| Kiểm thử (dev) | jsdom | 31.0.1 | MIT |
| Firmware | PubSubClient | 2.8 | MIT |
| Firmware | ArduinoJson | 6.21.6 | MIT |
| Firmware | DHT sensor library | 1.4.7 | MIT |
| Firmware | Adafruit Unified Sensor | 1.1.15 | Apache-2.0 |
| Frontend (CDN) | Bootstrap | 5.3.0 | MIT |
| Frontend (CDN) | Chart.js | 4.4.1 | MIT |
| Frontend (CDN) | chartjs-plugin-zoom | 2.0.1 | MIT |
| Frontend (CDN) | hammerjs | 2.0.8 | MIT |
| Frontend (CDN) | MQTT.js | 5.10.1 | MIT |

Phiên bản backend lấy từ `package-lock.json`, firmware là bản đã dùng để biên dịch, frontend là bản ghi trong thẻ `<script>`/`<link>` của `Frontend/*.html`.

## Bảo mật

* Không commit `.env`, `esp32/secrets.h`, `Frontend/config.js` (cả ba đã nằm trong `.gitignore`); chỉ commit các file mẫu `.env.example`, `esp32/secrets.example.h`, `Frontend/config.example.js`.
* `Frontend/config.js` được backend phục vụ công khai cho trình duyệt, nên tài khoản MQTT đặt trong đó phải là tài khoản dashboard **chỉ đọc** (trên broker chỉ cấp quyền subscribe, dashboard chỉ subscribe topic telemetry; xem `docs/deploy.md`), không dùng tài khoản của backend hay ESP32.
* Backend và ESP32 dùng tài khoản MQTT riêng, có quyền publish theo ACL.

## Tài liệu

* [`docs/huong-dan-phan-cung.md`](docs/huong-dan-phan-cung.md): đấu nối phần cứng.
* [`docs/deploy.md`](docs/deploy.md): deploy backend lên AWS.
* [`docs/hieu-chuan-cam-bien.md`](docs/hieu-chuan-cam-bien.md): hiệu chuẩn cảm biến.
* [`docs/fault-tolerance.md`](docs/fault-tolerance.md): chịu lỗi mất mạng.
* [`docs/latency.md`](docs/latency.md): đo độ trễ.
