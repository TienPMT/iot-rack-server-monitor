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
* **Node.js**: Phiên bản v16.x trở lên.
* **Cơ sở dữ liệu**: MongoDB (Cục bộ hoặc MongoDB Atlas).
* **Thư viện cốt lõi**:
  * `express`: Xây dựng REST API.
  * `mongoose`: Tương tác với MongoDB.
  * `mqtt`: Kết nối và xử lý bản tin từ HiveMQ/EMQX Cloud.
  * `jsonwebtoken` & `bcryptjs`: Xác thực, cấp phát Token và băm mật khẩu bảo mật.
  * `cors`: Xử lý chính sách bảo mật trình duyệt.

### 2. Nền tảng Frontend (Lớp 5)
* HTML5, CSS3, JavaScript ES6.
* **Bootstrap 5**: Hỗ trợ thiết kế giao diện dạng lưới, tương thích thiết bị di động (Responsive).
* **Chart.js**: Vẽ biểu đồ chuỗi thời gian cho nhiệt độ và độ ẩm.

## Hướng dẫn cài đặt và khởi chạy

**Bước 1: Cài đặt thư viện**
Mở Terminal, di chuyển vào thư mục dự án và chạy lệnh cài đặt:
\`\`\`bash
npm install express mongoose mqtt cors jsonwebtoken bcryptjs
\`\`\`

**Bước 2: Cấu hình môi trường**
Tạo file `.env` tại thư mục gốc và khai báo các thông số sau (không commit file này):
\`\`\`text
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/rack_server_monitor
JWT_SECRET=your_jwt_secret_key_here
MQTT_HOST=mqtts://your_broker_url_here:8883
MQTT_USER=your_username
MQTT_PASS=your_password
\`\`\`

**Bước 3: Khởi động hệ thống**
Khởi chạy máy chủ Backend:
\`\`\`bash
node Backend/server.js
\`\`\`
Sau khi Terminal báo kết nối MongoDB và MQTT thành công, mở file `Frontend/login.html` bằng trình duyệt (hoặc Live Server) để bắt đầu sử dụng.

> Ghi chú (bổ sung): biến broker trong `.env` thực tế là `MQTT_URL` (xem `.env.example`), không phải `MQTT_HOST` như khối ở trên; `dotenv` cũng là thư viện bắt buộc (đã khai báo trong `package.json`, nên chỉ cần `npm install`). Giao diện nên mở qua `http://localhost:3000/login.html` (backend phục vụ file tĩnh), không mở trực tiếp file HTML. Phiên bản Node.js cần **≥ 20.19** (Mongoose 9 yêu cầu `node >=20.19.0`, Express 5 yêu cầu `>= 18`), không phải v16 như dòng ở mục yêu cầu.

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

## Cài đặt tái lập

1. Sao chép cấu hình: `cp .env.example .env`, rồi điền giá trị thật (không commit `.env`).
2. Cài thư viện: `npm install`.
3. Chạy MongoDB cục bộ bằng Docker: `docker run -d --name rack-mongo -p 27017:27017 mongo:7` (đặt `MONGO_URI=mongodb://127.0.0.1:27017/rack_server_monitor`).
4. Chạy kiểm thử: `npm test`.
5. Chạy backend: `npm start` (cổng theo `PORT`, mặc định 3000).
6. Mở `http://localhost:3000/login.html`.
7. Tạo tài khoản admin: `ADMIN_USERNAME=<tên> ADMIN_PASSWORD=<mật khẩu> npm run create-admin`.

## Nạp firmware

1. Mở `esp32/esp32.ino` bằng Arduino IDE, chọn board **ESP32 Dev Module**, tốc độ Serial 115200.
2. Cài thư viện (Library Manager): PubSubClient 2.8, ArduinoJson 6.x (sketch dùng API v6, không dùng v7), DHT sensor library, Adafruit Unified Sensor.
3. Điền thông tin Wi-Fi và MQTT broker ngay trong sketch (không đưa thông tin thật lên git). ESP32 chỉ kết nối được Wi-Fi 2.4 GHz.
4. Rút nguồn 12 V trước khi cắm USB để nạp (xem `docs/huong-dan-phan-cung.md`).

## API

| Method | Đường dẫn | Xác thực | Mục đích |
|---|---|---|---|
| POST | `/api/register` | không | Đăng ký tài khoản |
| POST | `/api/login` | không (có giới hạn số lần thử) | Đăng nhập, nhận JWT |
| GET | `/api/health` | không | Kiểm tra trạng thái backend |
| GET | `/api/history` | JWT | Lịch sử cảm biến (lọc theo khoảng thời gian) |
| GET | `/api/rules` | JWT | Xem ngưỡng của rule engine |
| PUT | `/api/rules` | JWT + admin | Cập nhật ngưỡng |
| POST | `/api/control` | JWT + admin | Điều khiển thủ công thiết bị |
| GET | `/api/metrics/latency` | JWT | Số đo độ trễ |
| GET | `/api/device/status` | JWT | Trạng thái online/offline của thiết bị, kèm `last_telemetry_at`, `telemetry_stale` (quá 120 s không có telemetry), `sensor_error` (`dht22` hoặc `null`) |

Đặc tả đầy đủ (body, mã lỗi, bảo mật) nằm ở `docs/api/openapi.json` (OpenAPI 3.0.3), được test `Backend/tests/openapi.test.js` đối chiếu với router. Xem bằng cách import file vào Postman (Import > File) hoặc dán nội dung vào https://editor.swagger.io. Hướng dẫn làm bộ test Postman: `docs/api/HUONG-DAN-POSTMAN.md`.

## Dữ liệu

Bộ dữ liệu cảm biến thu thập thật được mô tả tại [`data/README.md`](data/README.md).

## Clip demo

Link: (cập nhật sau)

## Giấy phép

Mã nguồn của dự án theo giấy phép MIT, xem file [`LICENSE`](LICENSE). Thư viện bên thứ ba chính (giữ giấy phép riêng của từng thư viện):

| Thư viện | Giấy phép |
|---|---|
| express, mongoose, mqtt, jsonwebtoken, cors | MIT |
| bcryptjs | BSD-3-Clause |
| dotenv | BSD-2-Clause |
| PubSubClient | MIT |
| ArduinoJson | MIT |
| DHT sensor library | MIT |
| Adafruit Unified Sensor | Apache-2.0 |

## Tài liệu

* [`docs/huong-dan-phan-cung.md`](docs/huong-dan-phan-cung.md): đấu nối phần cứng.
* [`docs/deploy.md`](docs/deploy.md): deploy backend lên AWS.
* [`docs/hieu-chuan-cam-bien.md`](docs/hieu-chuan-cam-bien.md): hiệu chuẩn cảm biến.
* [`docs/fault-tolerance.md`](docs/fault-tolerance.md): chịu lỗi mất mạng.
* [`docs/latency.md`](docs/latency.md): đo độ trễ.
