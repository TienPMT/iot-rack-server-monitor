# Deploy backend lên AWS chạy 24/7

Viết ngày 2026-11-14. Mục tiêu: backend nhận MQTT và ghi DB **liên tục ≥7 ngày trước buổi bảo vệ** (đề bài mục 2.4). Nếu bảo vệ 26/11 thì phải chạy ổn định muộn nhất từ **18–19/11**.

Kiến trúc sau khi deploy:

```
ESP32 (nhà một bạn, sạc điện thoại 5V) --MQTT/TLS--> EMQX Cloud (Singapore)
                                                        |
AWS EC2 Singapore: Caddy (HTTPS :443) -> Node backend :3000 --> MongoDB Atlas M0 (AWS Singapore)
                         \-> phục vụ luôn Frontend (cùng domain)
```

ESP32 không nói chuyện với server, chỉ với EMQX. Vì vậy deploy **không cần sửa firmware**, chỉ cần đổi Wi-Fi nếu đặt mạch ở chỗ khác.

## 0. Điều kiện trước khi deploy (phải làm trong code)

Code hiện tại **chưa deploy được an toàn**, vì cấu hình bị viết cứng. Muốn đưa mật khẩu Atlas vào thì phải sửa code, mà sửa thế thì lộ mật khẩu lên GitHub. Cần xong trước:

1. **Task U1 của plan** (`docs/superpowers/plans/2026-11-13-be-fe-hardening.md`): backend đọc `MONGO_URI`, `JWT_SECRET`, `MQTT_URL`, `MQTT_USER`, `MQTT_PASS`, `PORT` từ biến môi trường.
2. **Backend phục vụ luôn thư mục `Frontend/`** (`express.static`). Frontend gọi API bằng đường dẫn tương đối `/api` thay vì `http://localhost:3000/api` (hiện ở `Frontend/login.html:89`). Cùng domain thì không lo CORS hay "mixed content".
3. Code đã được **push lên GitHub**, nhánh dùng để deploy đã merge.

> Đã làm (2026-11-15): U1 xong, nhánh `feat/be-fe-hardening` đã push. Khi chưa merge vào `master` thì deploy từ nhánh này (xem bước 4).

## 1. Chi phí với credit 100$

Giá tham khảo (vùng Singapore, có thể đổi, kiểm tra lại trong AWS Pricing Calculator):

| Thứ | Khoảng/tháng |
|---|---|
| EC2 `t3.micro` chạy 24/7 | ~10$ |
| Ổ EBS gp3 8–20GB | ~1–2$ |
| IP công khai (Elastic IP), AWS tính phí IPv4 từ 2024 | ~3.6$ |
| MongoDB Atlas M0 | 0$ |
| **Tổng** | **~15$/tháng** |

100$ đủ chạy khoảng **6 tháng**, dư cho 3 tuần còn lại của môn. Cần kiểm tra:

- **Billing → Credits:** xem **ngày hết hạn** của credit (credit thường có hạn dùng).
- **Billing → Budgets → Create budget:** đặt ngân sách **20$** và gửi email cảnh báo khi vượt 50% và 80%. Để khỏi bất ngờ nếu quên tắt.
- Tài khoản mới đăng ký theo **Free plan** thì chỉ dùng được một số loại máy. `t3.micro` thuộc loại được dùng.

## 2. Tạo MongoDB Atlas M0 (miễn phí)

1. Vào mongodb.com/atlas → tạo cluster **M0 Free**. Provider **AWS**, region **Singapore (ap-southeast-1)**, cùng vùng với EC2 và EMQX cho nhanh.
2. **Database Access:** tạo user riêng cho backend (ví dụ `rack_backend`), quyền `readWrite`. Mật khẩu tạo ngẫu nhiên và **không dán vào chat, Zalo hay commit**.
3. **Network Access:**
   - Thêm **Elastic IP của EC2** (tạo ở bước 3) dạng `x.x.x.x/32`.
   - Thêm IP hiện tại của máy bạn nếu muốn dùng Compass. **Không** mở `0.0.0.0/0`.
4. **Connect → Drivers:** lấy chuỗi `mongodb+srv://...`, thêm tên DB `rack_server_monitor` vào sau dấu `/`. Đây là `MONGO_URI`.

## 3. Tạo máy EC2

Trong AWS Console, góc phải trên chọn region **Asia Pacific (Singapore) ap-southeast-1**.

1. **EC2 → Launch instance:**
   - Name: `rack-monitor`
   - AMI: **Ubuntu Server 24.04 LTS**
   - Instance type: **t3.micro**
   - **Key pair → Create:** loại ED25519, định dạng `.pem`. Tải về và chuyển vào `~/.ssh/rack-monitor.pem`, rồi chạy `chmod 600 ~/.ssh/rack-monitor.pem`. **Tuyệt đối không bỏ file này vào repo.**
   - **Nếu báo `not authorized to perform: ec2:CreateKeyPair ... explicit deny in a service control policy`** (tài khoản trong AWS Organization bị chặn): tạo key ở máy mình rồi import.
     ```bash
     ssh-keygen -t ed25519 -f ~/.ssh/rack-monitor -C rack-monitor
     cat ~/.ssh/rack-monitor.pub
     ```
     Rồi **EC2 → Key Pairs → Actions → Import key pair**, dán nội dung `.pub`. Sau đó SSH bằng `ssh -i ~/.ssh/rack-monitor ubuntu@EIP`. Nếu import cũng bị chặn thì dán public key vào **User data** (`#cloud-config` + `ssh_authorized_keys`) và chọn "Proceed without a key pair", hoặc dùng EC2 Instance Connect trên trình duyệt.
   - Storage: 20GB gp3.
2. **Security group (tường lửa):**

   | Cổng | Nguồn | Để làm gì |
   |---|---|---|
   | 22 (SSH) | **My IP** | chỉ máy bạn SSH vào được |
   | 80 (HTTP) | Anywhere | Caddy lấy chứng chỉ và chuyển sang HTTPS |
   | 443 (HTTPS) | Anywhere | dashboard và API |

   **Không mở cổng 3000** ra ngoài: backend chỉ đi qua Caddy.
3. **Elastic IPs → Allocate → Associate** vào máy `rack-monitor`. Như vậy IP không đổi khi khởi động lại máy. Ghi lại IP này, gọi là `EIP` ở dưới. Thêm `EIP/32` vào Network Access của Atlas (bước 2.3).

## 4. Cài đặt trên server

SSH vào máy:

```bash
ssh -i ~/.ssh/rack-monitor.pem ubuntu@EIP
```

Cài Node 24 LTS và git, rồi lấy code:

```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git
node -v        # phải ra v24.x

git clone https://github.com/TienPMT/iot-rack-server-monitor.git
cd iot-rack-server-monitor
npm install --omit=dev
```

Khi `feat/be-fe-hardening` chưa merge vào `master`, `git clone` mặc định (nhận `master`) sẽ thiếu `Backend/config`. Clone đúng nhánh: `git clone -b feat/be-fe-hardening <url>`. Nếu đã clone `master`: `git fetch origin && git checkout feat/be-fe-hardening && npm install --omit=dev`.

Repo để **private** thì `git clone` sẽ hỏi đăng nhập. Khi đó tạo **Deploy key** (chỉ đọc) trong GitHub repo → Settings → Deploy keys.

`t3.micro` chỉ có 1GB RAM. Nếu `npm install` bị "Killed" thì tạo 1GB swap:

```bash
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 5. File cấu hình bí mật (chỉ nằm trên server)

```bash
sudo mkdir -p /etc/rack-monitor
sudo nano /etc/rack-monitor/env
```

Nội dung, thay bằng giá trị thật (gõ trực tiếp trên server, không lưu vào repo):

```
NODE_ENV=production
PORT=3000
MONGO_URI=mongodb+srv://<user>:<mật khẩu>@<cluster>/rack_server_monitor?retryWrites=true&w=majority
JWT_SECRET=<chuỗi ngẫu nhiên, tạo bằng: openssl rand -hex 32>
MQTT_URL=mqtts://<host EMQX>:8883
MQTT_USER=<user MQTT của backend>
MQTT_PASS=<mật khẩu MQTT>
```

Khoá quyền đọc:

```bash
sudo chmod 600 /etc/rack-monitor/env && sudo chown root:root /etc/rack-monitor/env
```

**Lỗi hay gặp ở bước này:**
- Các `<...>` trong mẫu chỉ là chỗ trống: **không giữ dấu `<` `>`** (ví dụ `JWT_SECRET=<abc>` sai, đúng là `JWT_SECRET=abc`).
- `MONGO_URI` chứa `&`, nên **đừng nạp file bằng `source` / `. file` trong bash** (dấu `&` cắt dòng lệnh và biến không được gán). systemd đọc file này bình thường. Để chạy script một lần với file env, dùng `sudo node --env-file=/etc/rack-monitor/env ...`.
- Backend không in lỗi MQTT. Nếu log không có dòng `Backend Node.js da ket noi EMQX Cloud!` thì MQTT chưa kết nối: kiểm tra `MQTT_URL` (`mqtts://<host>:8883`), user và mật khẩu của tài khoản broker dành cho backend (xem mục "Phân quyền broker" cuối file).
- Secret đã lỡ dán vào chat hay commit thì tạo lại bằng `openssl rand -hex 32`.

## 6. Chạy backend như một dịch vụ (tự chạy lại khi lỗi hoặc khởi động lại máy)

```bash
sudo nano /etc/systemd/system/rack-monitor.service
```

```ini
[Unit]
Description=Rack monitor backend
After=network-online.target
Wants=network-online.target

[Service]
User=ubuntu
WorkingDirectory=/home/ubuntu/iot-rack-server-monitor
EnvironmentFile=/etc/rack-monitor/env
ExecStart=/usr/bin/node Backend/server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now rack-monitor
sudo systemctl status rack-monitor        # phải thấy "active (running)"
journalctl -u rack-monitor -f             # xem log trực tiếp, Ctrl+C để thoát
```

Mất kết nối Atlas thì backend tự thoát (`process.exit(1)`), sau 5 giây systemd chạy lại.

## 7. HTTPS bằng Caddy (miễn phí, tự gia hạn chứng chỉ)

Không có tên miền thì dùng **sslip.io**: `EIP` dạng `13.250.1.2` sẽ có tên `13-250-1-2.sslip.io`, trỏ sẵn về IP đó.

```bash
sudo apt install -y caddy
sudo nano /etc/caddy/Caddyfile
```

```
13-250-1-2.sslip.io {
    reverse_proxy localhost:3000
}
```

```bash
sudo systemctl reload caddy
```

Mở `https://13-250-1-2.sslip.io/login.html`. Có ổ khoá là xong. Đăng nhập qua HTTPS cũng là **một biện pháp bảo mật** để ghi vào chương 5 của báo cáo.

## 8. Đưa dữ liệu cũ lên Atlas

File `data/rack_server_monitor.sensordatas.json` chứa 877 bản ghi thật, tháng 10/2026. Cách dễ nhất là dùng **MongoDB Compass** trên laptop:

1. Kết nối Compass bằng `MONGO_URI` (IP laptop phải có trong Network Access).
2. DB `rack_server_monitor` → collection `sensordatas` → **Add data → Import JSON**.

Hoặc dùng dòng lệnh (cần cài MongoDB Database Tools):

```bash
mongoimport --uri "$MONGO_URI" --collection sensordatas --jsonArray --file data/rack_server_monitor.sensordatas.json
```

Không cài thêm công cụ, chạy ngay trên EC2 từ thư mục repo (lệnh một dòng, giữ nguyên `_id`, chạy lại không nhân đôi bản ghi):

```bash
cd ~/iot-rack-server-monitor && sudo node --env-file=/etc/rack-monitor/env -e 'const{MongoClient}=require("mongodb");const{EJSON}=require("bson");const fs=require("fs");(async()=>{const docs=EJSON.parse(fs.readFileSync("data/rack_server_monitor.sensordatas.json","utf8"));const c=await MongoClient.connect(process.env.MONGO_URI);const col=c.db().collection("sensordatas");let n=0;try{n=(await col.insertMany(docs,{ordered:false})).insertedCount}catch(e){n=e.result?.insertedCount??0}console.log("inserted",n,"of",docs.length);console.log("tong trong collection:",await col.countDocuments());await c.close()})().catch(e=>{console.error("ERR:",e.message);process.exit(1)})'
```

## 9. Kiểm tra hệ thống chạy đủ 7 ngày

- **Mỗi ngày một lần:**
  - `journalctl -u rack-monitor --since "1 hour ago" | tail`: phải thấy dữ liệu đến đều.
  - Trên Atlas (Collections), sắp xếp theo `timestamp` giảm dần: bản ghi mới nhất phải cách hiện tại vài giây.
- Mỗi giờ khoảng **720 bản ghi** (5 giây một bản ghi). Thấp hơn nhiều là ESP32 mất Wi-Fi hoặc mất điện.
- ESP32 đặt ở nhà một bạn: cắm **sạc điện thoại 5V vào cổng Micro USB** (an toàn như cắm laptop). Không dùng adapter 12V và LM2596 cho việc chạy 24/7.

**Lưu ý khi dev ở máy cá nhân:** backend trên laptop vẫn nối vào cùng broker. Nó vẫn **gửi lệnh relay** và ghi vào **Mongo local**. Đây là lý do plan có task "chỉ gửi lệnh khi trạng thái đổi". Khi demo, chỉ để backend trên server chạy.

## 10. Cập nhật code mới lên server

```bash
ssh -i ~/.ssh/rack-monitor.pem ubuntu@EIP
cd iot-rack-server-monitor && git pull && npm install --omit=dev
sudo systemctl restart rack-monitor && journalctl -u rack-monitor -n 30
```

Tạo tài khoản admin (chỉ làm một lần; trên server không có `.env` nên phải nạp file env của systemd, `npm run create-admin` sẽ báo thiếu biến):

```bash
sudo ADMIN_USERNAME=<tên> ADMIN_PASSWORD='<mật khẩu ≥ 8 ký tự>' node --env-file=/etc/rack-monitor/env Backend/scripts/createAdmin.js
```

Dữ liệu trong Atlas giữ nguyên khi cập nhật code. Chỉ **thêm** trường mới, không đổi hay xoá trường cũ, để dữ liệu 7 ngày vẫn đọc được.

Từ phiên bản này, cấu hình MQTT của frontend nằm trong `Frontend/config.js` (file này bị git bỏ qua). Trên server, tạo file bằng cách sao chép `Frontend/config.example.js` thành `Frontend/config.js`, rồi điền tài khoản `rack_web` (tài khoản chỉ có quyền subscribe).

Nếu trên server vẫn còn bản `Frontend/app.js` sửa tay, hãy bỏ thay đổi đó trước khi pull: `git checkout -- Frontend/app.js && git pull && npm install --omit=dev`, sau đó tạo `config.js` như trên. Không dùng `git stash pop` vì sẽ xung đột với `app.js` mới.

Lưu ý: `config.js` được Express phục vụ công khai, nên chỉ được đặt tài khoản chỉ đọc (subscribe-only) vào đó.

## 10b. Cập nhật lên bản có chịu lỗi cảm biến (fix/sensor-error-silence)

Bản này sửa sự cố DHT22 treo làm thiết bị im lặng 1,5 ngày.

**Trước khi làm:** nhánh `fix/sensor-error-silence` phải được merge vào `master` (qua Pull Request) trước. Server chạy `master`, nên `git pull` trên server chỉ lấy được bản này sau khi đã merge.

**Thay đổi:**

- Backend: nhận gói chỉ có nước `{"water_leak": bool, "sensor_error": "dht22"}`, log cảnh báo khi im lặng quá 2 phút, `GET /api/device/status` có thêm `last_telemetry_at`, `telemetry_stale`, `sensor_error`.
- Frontend: hiện "Lỗi cảm biến" và dữ liệu cũ. Kèm frontend mới từ master của Tuấn, bản này đọc MQTT từ `Frontend/config.js` (file bị `.gitignore` bỏ qua, phải tạo trên server).
- Firmware: gửi gói lỗi cảm biến, khởi tạo lại DHT22, tự khởi động lại. Nạp riêng bằng Arduino IDE (xem bên dưới).
- Firmware: tự khởi động lại tối đa 3 lần liên tiếp do DHT22 (`DHT_MAX_AUTO_RESTARTS`), sau đó chỉ khởi tạo lại cảm biến và vẫn gửi gói lỗi; bộ đếm về 0 khi đọc lại được hoặc khi cấp điện lại. `ESP.restart()` là soft reset, **không** cắt nguồn DHT22 (cảm biến lấy điện từ ray 3V3), nên không tương đương rút điện.
- Backend: gói lỗi cảm biến không có nhiệt độ nên rule engine giữ nguyên lệnh quạt/nguồn đã gửi trước đó (quạt đang chạy không bị tắt); luật rò nước vẫn chạy.
- Không đổi schema. Chỉ thêm trường mới nên dữ liệu cũ vẫn đọc được.

**Các bước trên server:**

```bash
ssh -i ~/.ssh/rack-monitor.pem ubuntu@EIP
cd iot-rack-server-monitor
git rev-parse --short HEAD          # ghi lại commit hiện tại để rollback
git status --short                  # xem có sửa tay nào không
git checkout -- Frontend/app.js     # chỉ khi app.js còn bản sửa tay (như mục 10)
git pull
[ -f Frontend/config.js ] || cp Frontend/config.example.js Frontend/config.js
nano Frontend/config.js             # điền URL broker, username, password của tài khoản rack_web (chỉ subscribe)
npm install --omit=dev
sudo systemctl restart rack-monitor
```

Không dùng `git stash pop`. Không ghi mật khẩu thật vào tài liệu hay commit `config.js`.

Nếu `Frontend/config.js` đã có trên server thì giữ nguyên, không chép đè bằng `config.example.js` (lệnh `[ -f ... ] ||` ở trên chỉ chép khi file chưa có); chỉ mở ra kiểm tra.

**Kiểm tra:**

```bash
journalctl -u rack-monitor -n 30
```

- Có dòng `Backend Node.js da ket noi EMQX Cloud!`.
- Khi ESP32 đang chạy, cứ 5 giây có dòng `Da luu thanh cong vao CSDL!`.
- `GET /api/device/status` (Bearer token) trả thêm `last_telemetry_at`, `telemetry_stale`, `sensor_error`. Bình thường `telemetry_stale` là `false` và `sensor_error` là `null`.
- Tắt ESP32 hơn 2 phút: log có dòng `CANH BAO: khong nhan telemetry <n> phut (goi cuoi <thời điểm>)` (đúng một lần), `telemetry_stale` thành `true`. Bật lại thì có dòng `Telemetry phuc hoi sau <n> phut im lang`. Nếu backend vừa khởi động mà chưa có gói nào, dòng là `CANH BAO: chua nhan telemetry nao sau <n> phut tu khi khoi dong backend`.
- Mở `login.html`, đăng nhập, dashboard nhận số liệu realtime (nếu không, kiểm tra `Frontend/config.js`).

**Rollback:**

```bash
git checkout <commit đã ghi lại>
npm install --omit=dev
sudo systemctl restart rack-monitor
```

`Frontend/config.js` bị git bỏ qua nên giữ nguyên, không ảnh hưởng. Muốn quay lại nhánh chính sau đó: `git checkout master`.

**Cảnh báo rollback:** nếu firmware mới đã được nạp vào ESP32, backend cũ sẽ từ chối gói lỗi cảm biến (`{"water_leak": ..., "sensor_error": "dht22"}`), nên khi DHT22 lỗi thiết bị lại "im lặng" như sự cố cũ (không lưu dữ liệu, không chạy luật rò nước). Khi rollback backend thì nạp lại cả firmware cũ, hoặc giữ backend mới.

**Nạp firmware (Arduino IDE):**

1. Bấm Verify trước, chỉ Upload khi biên dịch không lỗi.
2. An toàn: rút adapter 12 V và dây VIN trước khi cắm USB vào laptop. Không bao giờ để USB và 12 V cùng cấp.
3. Mở Serial Monitor 115200. Khi DHT22 lỗi sẽ thấy: `Gui goi loi cam bien: {...}` mỗi 5 giây, `LOI: DHT22 loi lien tiep, khoi tao lai cam bien` (khoảng 30 giây), `LOI: DHT22 loi lien tuc qua lau, khoi dong lai ESP32...` (5 phút). Khi đọc lại được: `DHT22 doc lai binh thuong`.
   Dòng khởi động lại có số lần: `... khoi dong lai ESP32 (lan <n>)...`. Sau 3 lần liên tiếp mà DHT22 vẫn lỗi: `LOI: DHT22 van loi sau so lan khoi dong lai toi da, chi khoi tao lai cam bien` (không khởi động lại nữa). Khởi động lại là soft reset, không cắt nguồn DHT22; muốn cắt nguồn thật thì rút adapter, hoặc (sửa phần cứng sau này) cấp VCC của DHT22 từ một chân GPIO.

## 10c. Chuyển sang giao diện React (frontend-react/dist)

Bản này đưa giao diện React (build sẵn trong `frontend-react/dist/`) lên server. Server không cần build.

**Các bước trên server:**

1. Merge các PR React vào `master`. Các PR này xếp chồng (PR sau có base là nhánh của PR trước), nên phải merge **theo thứ tự từ #12 đến PR cuối**; merge PR #12 trước vào `feat/chart-zoom` rồi `feat/chart-zoom` vào `master`. Sau đó trên server chạy:
```bash
cd iot-rack-server-monitor && git pull && npm install --omit=dev
```
(server không cần build; `frontend-react/dist/` đã có trong repo)

2. Mở file env bí mật trên server (đường dẫn như mục 5: `/etc/rack-monitor/env`) và thêm dòng:
```
FRONTEND_DIR=frontend-react/dist
```

3. Restart service (như mục 6):
```bash
sudo systemctl restart rack-monitor
```

4. `Frontend/config.js`: không cần chép. Backend tự trả `Frontend/config.js` khi `dist/` không có file này. Giữ nguyên `Frontend/config.js` trên server.

5. Kiểm tra: mở `https://<domain>/#/login`, đăng nhập, thấy số realtime; `curl -I https://<domain>/config.js` trả 200.

6. Rollback: xoá dòng `FRONTEND_DIR`, restart (`sudo systemctl restart rack-monitor`), server quay về `Frontend/` cũ.

## 10d. Cập nhật lên bản có lịch sử lệnh, nhật ký thao tác và quản lý tài khoản

Bản này thêm thẻ "Lệnh điều khiển gần nhất", các mục admin "Lịch sử lệnh", "Quản lý người dùng" và "Nhật ký thao tác". Đăng ký tự do chuyển sang chờ admin duyệt. Không thêm biến môi trường, không thêm thư viện.

```bash
cd iot-rack-server-monitor && git pull
sudo systemctl restart rack-monitor && sleep 3 && systemctl is-active rack-monitor
```

- `npm install` không cần, vì `dependencies` không đổi.
- CSDL: chỉ **thêm**. Bảng `latencysamples` có thêm trường `commands` và `actor`. Bảng `users` có thêm trường `status` (`active`, `pending`, `disabled`). Tài khoản cũ không có trường này vẫn được coi là đang hoạt động. Bảng mới `auditlogs` do Mongoose tự tạo. Không cần chạy lệnh chuyển dữ liệu.
- Đăng ký mới ở trạng thái chờ duyệt. Admin vào mục "Quản lý người dùng", bấm Duyệt. Admin tạo tài khoản ở mục này thì dùng được ngay.
- Admin đầu tiên vẫn tạo bằng `Backend/scripts/createAdmin.js` như mục 10. Script này cũng mở lại một admin bị khóa.
- Mỗi request có đăng nhập giờ đọc tài khoản trong CSDL một lần, nên tài khoản bị khóa hoặc bị xóa mất quyền ngay, không phải chờ token hết hạn.
- Rollback: `git checkout <commit trước>` rồi restart. Các trường và bảng mới để lại không ảnh hưởng bản cũ. Riêng tài khoản đang `pending` sẽ đăng nhập được ở bản cũ, vì bản cũ không đọc `status`.

## 11. Bảo mật và dọn dẹp

- Không commit: file `.pem`, `/etc/rack-monitor/env`, `.env`, chuỗi `MONGO_URI`.
- Mật khẩu MQTT hiện đang nằm trong code trên GitHub. Nên **đổi mật khẩu MQTT trong EMQX**, rồi chỉ đặt mật khẩu mới vào file env của server. Tài khoản cũ vẫn còn trong lịch sử git nên bắt buộc phải đổi (rotate) mật khẩu.
- Sau khi bảo vệ xong:
  - **Terminate** máy EC2 và **Release** Elastic IP (IP vẫn bị tính tiền nếu chỉ dừng máy mà không release).
  - Xoá cluster Atlas nếu không dùng nữa.

## 12. Lỗi thường gặp

| Triệu chứng | Nguyên nhân hay gặp |
|---|---|
| Log báo `MongoServerSelectionError` | Chưa thêm `EIP/32` vào Atlas Network Access, hoặc sai mật khẩu trong `MONGO_URI` |
| SSH báo `Connection timed out` | IP nhà bạn đã đổi, cập nhật luật cổng 22 về **My IP** mới |
| Caddy không cấp được HTTPS | Cổng 80 hoặc 443 chưa mở, hoặc sai tên `...sslip.io` |
| Web mở được nhưng đăng nhập lỗi | Frontend còn gọi `http://localhost:3000/api` (xem bước 0.2) |
| Dashboard không có số realtime | Frontend nối thẳng EMQX qua `wss:8084`. Kiểm tra EMQX còn chạy và tài khoản MQTT của frontend. Kiểm tra `Frontend/config.js` có tồn tại không (thiếu thì dashboard hiện "Thiếu cấu hình MQTT") |
| Backend chạy nhưng không có dòng `da ket noi EMQX Cloud!` | MQTT sai user/mật khẩu hoặc URL. Backend không in lỗi MQTT; thử kết nối riêng bằng `node --env-file=... -e` như ở bước 5 |
| Dữ liệu không đến dù server chạy | ESP32 chưa nạp lại firmware với host và tài khoản EMQX mới. Sửa file `.ino` không đổi firmware trong chip, phải bấm Upload |
| `EC2 CreateKeyPair ... explicit deny` | Xem bước 3 (import key hoặc user data) |
| Trang trắng sau khi chuyển React | Kiểm tra `frontend-react/dist/index.html` có trên server và `FRONTEND_DIR` viết đúng; xem console trình duyệt có lỗi tải `config.js` không |

## Phân quyền broker (EMQX Cloud, đã áp dụng)

Mỗi thành phần dùng một tài khoản MQTT riêng, chỉ có quyền nó cần (Access Control → Authorization → Username):

| Tài khoản của | Publish | Subscribe |
|---|---|---|
| ESP32 | `rack01/telemetry`, `rack01/ack`, `rack01/status` | `rack01/control` |
| Backend (`MQTT_USER` trong `/etc/rack-monitor/env`) | `rack01/control` | `rack01/telemetry`, `rack01/ack`, `rack01/status` |
| Dashboard (trình duyệt) | (cấm `rack01/#`) | `rack01/telemetry` |

- Tab All Users có luật `#`, Publish & Subscribe, Deny: xét sau cùng nên mọi thao tác không được cho phép đều bị chặn. Gói Serverless không có nút chuyển whitelist nên giao diện vẫn ghi "Blacklist mode", đây là cách EMQX hướng dẫn cho Serverless.
- Thêm topic mới vào code thì phải thêm luật cho đúng tài khoản, nếu không bản tin bị chặn mà không báo lỗi rõ.
- `Connection refused: Not authorized` khi backend khởi động là sai username/mật khẩu hoặc tài khoản chưa có ở Authentication (không phải lỗi luật topic). Sửa env rồi `sudo systemctl restart rack-monitor`.
- Chạy backend trên laptop cũng phải dùng tài khoản backend trong `.env`, tài khoản ESP32 không subscribe được telemetry.

