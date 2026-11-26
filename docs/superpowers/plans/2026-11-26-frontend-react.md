# Frontend React (Tuấn): Kế hoạch triển khai

> **Cho agent thực thi:** BẮT BUỘC dùng superpowers:executing-plans (hoặc subagent-driven-development). Mỗi Task = 1 commit. TDD: viết test, chạy thấy FAIL, rồi mới viết code, chạy thấy PASS, rồi commit.

**Mục tiêu:** Viết lại dashboard bằng Vite + React (JS) trong `frontend-react/`, giữ nguyên mọi hành vi của `Frontend/` cũ. Sau đó thêm toast, xuất CSV, dark mode và panel sự kiện thiết bị. Bản build `frontend-react/dist/` được commit. Backend chọn thư mục giao diện qua `FRONTEND_DIR`.

**Kiến trúc:** SPA dùng HashRouter (`#/login`, `#/`), không cần SPA fallback ở backend. Logic thuần nằm trong `src/lib/*` (port 1:1 từ `Frontend/app.js` / `api.js` / `login.js`), hooks nằm trong `src/hooks/*`, UI nằm trong `src/components/*` và `src/pages/*`. Cấu hình MQTT lấy lúc chạy từ `window.RACK_CONFIG` do `<script src="config.js">` (không bundle) nạp vào. Backend serve `FRONTEND_DIR` và trả `config.js` dự phòng từ `Frontend/`.

**Tech stack (pin chính xác):** react 18.3.1, react-dom 18.3.1, react-router-dom 6.28.0, bootstrap 5.3.3, chart.js 4.4.1, react-chartjs-2 5.2.0, chartjs-plugin-zoom 2.0.1, mqtt 5.10.1. Dev: vite 5.4.11, @vitejs/plugin-react 4.3.4, vitest 2.1.8, jsdom 25.0.1, @testing-library/react 16.1.0, @testing-library/dom 10.4.0, @testing-library/jest-dom 6.6.3, @testing-library/user-event 14.5.2. Môi trường: Node v24.19.0, npm 11.17.0.

**Deadline:** 3/12/2026.

## Ràng buộc chung

- Không sửa gì trong `Frontend/` và `tests/frontend/`. `npm test` ở root phải xanh sau mọi Task (backend test cần Mongo local).
- Không thêm dependency vào `package.json` ở root. Chỉ thêm script `test:react`.
- Không có dữ liệu giả hay ngẫu nhiên trong app. Không commit `config.js` thật. `frontend-react/public/` không được chứa `config.js`.
- Giữ nguyên key localStorage `token`, `role` như `Frontend/api.js`. Giữ nguyên các chuỗi tiếng Việt của bản cũ (copy nguyên văn từ `Frontend/app.js` / `login.js`).
- Giữ id DOM như bản cũ (`currentTemp`, `currentHum`, `currentWater`, `deviceBadge`, `modeBadge`, `mqttStatus`, `userRole`, `logoutBtn`, `staleNote`, `rulesCard`, `rulesMsg`, `saveRules`, `controlCard`, `fanCmd`, `alarmCmd`, `controlMsg`, `sendCmd`, `lastCmd`, `historyMsg`, các nút `data-range`, id các input rules) để test port dễ và CSS tương đương.
- Test không mở mạng thật: `fetch` = `vi.fn`, `mqtt` = `vi.mock`, `react-chartjs-2` `Line` = mock.
- Commit message theo dạng `feat(react): ...` / `test(react): ...` / `chore(react): ...` / `feat(backend): ...` / `docs: ...`.
- Lệnh test React: `npm --prefix frontend-react test` (hoặc `npm run test:react` ở root).

## Task 0: Nhánh (không commit)

- [ ] `git checkout feat/chart-zoom && git checkout -b feat/frontend-react` (nhánh có commit zoom `03be27d` chưa merge; ghi điều này vào PR).
- [ ] `npm test` ở root: xanh (ghi lại số test để so sánh sau).

---

## Task 1: Scaffold `frontend-react/` [mechanical]

**Files tạo:**
- `frontend-react/.npmrc`: `save-exact=true`
- `frontend-react/package.json`:
```json
{
  "name": "rack-frontend-react",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview", "test": "vitest run" },
  "dependencies": {
    "bootstrap": "5.3.3", "chart.js": "4.4.1", "chartjs-plugin-zoom": "2.0.1", "mqtt": "5.10.1",
    "react": "18.3.1", "react-chartjs-2": "5.2.0", "react-dom": "18.3.1", "react-router-dom": "6.28.0"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.0", "@testing-library/jest-dom": "6.6.3", "@testing-library/react": "16.1.0",
    "@testing-library/user-event": "14.5.2", "@vitejs/plugin-react": "4.3.4", "jsdom": "25.0.1",
    "vite": "5.4.11", "vitest": "2.1.8"
  }
}
```
- `frontend-react/vite.config.js`:
```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { proxy: { '/api': 'http://localhost:3000', '/config.js': 'http://localhost:3000' } },
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'], include: ['tests/**/*.test.{js,jsx}'] },
});
```
  (Lúc dev, `/config.js` đi qua proxy tới backend local, backend trả `Frontend/config.js`.)
- `frontend-react/index.html`: `lang="vi"`, meta viewport, title `Rack Server Monitor`, `<div id="root"></div>`, rồi **theo đúng thứ tự** `<script src="config.js"></script>` và `<script type="module" src="/src/main.jsx"></script>`.
- `frontend-react/src/main.jsx`: import `bootstrap/dist/css/bootstrap.min.css`, `./styles/style.css`, rồi render `<React.StrictMode><App/></React.StrictMode>` vào `#root`.
- `frontend-react/src/App.jsx`: tạm thời chỉ trả `<div>Rack Server Monitor</div>`.
- `frontend-react/src/styles/style.css`: copy nguyên văn `Frontend/style.css`.
- `frontend-react/tests/setup.js`: `import '@testing-library/jest-dom/vitest'`, rồi `afterEach(() => { cleanup(); localStorage.clear(); window.location.hash = ''; vi.restoreAllMocks(); })`.
- **Sửa** `.gitignore` (root), thêm cuối file:
```
# Frontend React: không commit config thật; giữ lock của frontend-react
frontend-react/node_modules/
frontend-react/public/config.js
frontend-react/dist/config.js
!frontend-react/package-lock.json
```
- **Sửa** `package.json` root: thêm `"test:react": "npm --prefix frontend-react test"` vào `scripts`. Không đổi `test`.

**Test viết trước:** `frontend-react/tests/package.test.js`
- `every dependency version is pinned exactly`: đọc `package.json`, mọi giá trị trong `dependencies` + `devDependencies` khớp `/^\d+\.\d+\.\d+$/`.
- `index.html loads config.js as classic script before the module entry`: `index.html` chứa `<script src="config.js"></script>`, và vị trí của nó nhỏ hơn vị trí `type="module"`.
- `public/ has no config.js`: `!existsSync('public/config.js')`.

**Kiểm tra:** `npm --prefix frontend-react install` rồi `npm run test:react`: 3 pass. `git status` có `frontend-react/package-lock.json` và không có `node_modules`. `npm test` ở root vẫn xanh.
**Commit:** `chore(react): scaffold Vite + React app in frontend-react`

---

## Task 2: Backend `FRONTEND_DIR` + `config.js` dự phòng [logic nhẹ]

**Test viết trước:**
- `Backend/tests/frontendDir.test.js` (node:test):
  - Unit cho `resolveFrontendPaths(env, repoRoot)`:
    - `{}` cho ra `frontendDir === path.join(root,'Frontend')`, `configDir === path.join(root,'Frontend')`.
    - `{FRONTEND_DIR:'frontend-react/dist'}` cho ra `path.join(root,'frontend-react','dist')`.
    - Đường dẫn tuyệt đối giữ nguyên.
    - `FRONTEND_DIR: '   '` (rỗng) quay về mặc định.
  - Tích hợp (đặt env trước khi `require('../app')`, giống env giả của `app.test.js`): `fs.mkdtempSync` tạo `dirA` (chứa `index.html` = `<p>react-build</p>`) và `dirB`. Gán `FRONTEND_DIR=dirA`, `FRONTEND_CONFIG_DIR=dirB`.
    - `GET /` trả 200, body chứa `react-build`.
    - `config.js falls back to FRONTEND_CONFIG_DIR`: ghi `dirB/config.js` = `window.RACK_CONFIG={fallback:1}`, `GET /config.js` trả 200 và body chứa `fallback`.
    - `config.js in FRONTEND_DIR wins`: ghi `dirA/config.js` có `own`, body chứa `own`.
    - `config.js missing everywhere gives 404`: xoá cả hai file, status 404.
    - `fallback serves only config.js`: ghi `dirB/secret.txt`, `GET /secret.txt` trả 404.
- `Backend/tests/app.test.js` giữ nguyên (mặc định vẫn serve `Frontend/login.html`).

**Implementation:**
- Tạo `Backend/utils/frontendDir.js`:
```js
const path = require('path');
const pick = (v) => (typeof v === 'string' && v.trim() ? v.trim() : 'Frontend');
const resolveFrontendPaths = (env, repoRoot) => ({
    frontendDir: path.resolve(repoRoot, pick(env.FRONTEND_DIR)),
    configDir: path.resolve(repoRoot, pick(env.FRONTEND_CONFIG_DIR))
});
module.exports = { resolveFrontendPaths };
```
- Sửa `Backend/app.js`: thay hằng `FRONTEND_DIR` bằng `const { frontendDir, configDir } = resolveFrontendPaths(process.env, path.join(__dirname, '..'));`. Sau `app.use(express.static(frontendDir));` thêm:
```js
// Bản React (dist/) không chứa config.js: lấy bản trên server ở Frontend/config.js
app.get('/config.js', (req, res, next) => {
    res.sendFile(path.join(configDir, 'config.js'), (err) => { if (err) next(); });
});
```
- `.env.example`: thêm dòng comment `# FRONTEND_DIR=frontend-react/dist  (mặc định Frontend)`.
- Không thêm vào `loadConfig.js` (biến tuỳ chọn).

**Kiểm tra:** `npm test` (Mongo đang chạy): tất cả pass, gồm file mới.
**Commit:** `feat(backend): choose frontend folder via FRONTEND_DIR with config.js fallback`

---

## Task 3: `session.js` + `apiFetch.js` [logic]

**Test viết trước:** `frontend-react/tests/api.test.js` (port `tests/frontend/api.test.js`)
- `sends Bearer token`: `localStorage.token='t'`, gọi `apiFetch('/api/rules')`. `fetch` được gọi với `headers.Authorization === 'Bearer t'`, method `GET`.
- `sends JSON body for PUT`: `apiFetch('/x',{method:'PUT',body:{a:1}})` gửi `Content-Type: application/json` và `body === '{"a":1}'`.
- `parses JSON and empty body`: body `''` cho `data === null`. Body không phải JSON cho `data === null`.
- `401 clears token and role and goes to #/login`: kết quả `{status:401, ok:false}`, `localStorage.getItem('token')===null`, `role===null`, `window.location.hash==='#/login'`.
- `network error resolves status 0`: `fetch` reject, kết quả `{status:0, ok:false, data:null}`.
- `getRole only accepts admin|user`: `'root'` cho `null`.

**Implementation:**
- `src/lib/session.js`: `TOKEN_KEY='token'`, `ROLE_KEY='role'`, `getToken`, `getRole`, `setSession(token, role)`, `clearSession`, `goToLogin()` (`window.location.hash = '#/login'`; HashRouter tự nghe `hashchange`).
- `src/lib/apiFetch.js`: port nguyên `apiFetch` cũ (đọc `res.text()` rồi `JSON.parse`). Khi 401 thì `clearSession(); goToLogin();`. Gọi `window.fetch`. Chừa sẵn `let errorHandler = null; export function setApiErrorHandler(fn)` (Task 12 dùng; lúc này chưa gọi).

**Kiểm tra:** `npm run test:react`: pass.
**Commit:** `feat(react): session storage and apiFetch with 401 redirect`

---

## Task 4: Logic thuần (format, telemetry, badge) [logic, port 1:1]

**Test viết trước:** `frontend-react/tests/logic.test.js`
- `formatOneDecimal(48.79999924) === '48.8'`.
- `formatVnTime('2026-11-17T00:00:00Z')` chứa `07:00`. `formatVnDateTime(...)` chứa `07:00` và `17`. Ngày không hợp lệ cho `''`.
- `parseTelemetry`: các ca giống `tests/frontend/dashboard.test.js` dòng 92-107 (JSON hợp lệ cho object 3 trường; `water_leak:"no"` cho `null`; `temperature:null` cho `null`; `'null'` cho `null`; không phải JSON cho `null`). Gói sensor-error `{"sensor_error":"dht_timeout","water_leak":true}` cho `{sensor_error:'dht_timeout', water_leak:true}` (xem `sensor-error.test.js:24`).
- `tempLevel` / `humidityLevel`: rules `{fan:30, critical:40, hum:70}` thì t=30 là normal, 30.1 là warn, 40 là warn, 40.1 là critical; h=70 là normal, 70.1 là critical; rules `null` là normal.
- `pickDeviceBadge` (thứ tự ưu tiên: offline > stale > sensor_error > status):
  - `null` cho `{text:'Chưa rõ trạng thái', cls:'bg-secondary'}`.
  - `online` cho `Thiết bị trực tuyến` / `bg-success`. `offline` cho `Thiết bị mất kết nối` / `bg-danger`. `unknown` cho xám.
  - `{status:'online', telemetry_stale:true, last_telemetry_at:'2026-11-17T00:00:00Z'}` cho text bắt đầu `Mất dữ liệu (lần cuối ` và chứa `07:00`, `bg-warning`.
  - Stale nhưng không có `last_telemetry_at` cho text đúng `Mất dữ liệu`.
  - `{status:'online', sensor_error:'x'}` cho `Lỗi cảm biến` / `bg-warning`.
  - Stale + sensor_error thì ra Mất dữ liệu. Offline + stale + sensor_error thì ra Thiết bị mất kết nối.
  - Response cũ thiếu các trường mới mà `status:'online'` thì vẫn online.

**Implementation:**
- `src/lib/format.js`: `formatOneDecimal`, `formatVnTime`, `formatVnDateTime`, `isFiniteNumber` (copy từ `Frontend/app.js`).
- `src/lib/telemetry.js`: `parseTelemetry`, `tempLevel`, `humidityLevel`, `LEVEL_CLASSES = {warn:'text-warning', critical:'text-danger'}`.
- `src/lib/deviceBadge.js`: `DEVICE_BADGES`, `DEVICE_BADGE_UNKNOWN`, `pickDeviceBadge`. Thêm `isOfflineBadge(b)` dùng cho stale note.

**Kiểm tra:** pass. **Commit:** `feat(react): port telemetry, format and device badge logic`

---

## Task 5: Router, guard, trang Login [logic]

**Test helpers (tạo ở task này, dùng lại về sau):**
- `tests/helpers/fetchMock.js`: `installFetch(routes)` gán `window.fetch = vi.fn(async (url, init) => ...)`. Key route là `` `${method} ${url}` ``, value là `{status, body}`, hoặc `{reject:true}`, hoặc một hàm `(init) => Promise<{status, body}>` (để test thứ tự trả về và trạng thái nút). Response giả gồm `{status, ok: status>=200&&status<300, text: async()=>JSON.stringify(body), json: async()=>body}`. Route không khai báo trả `{status:404, body:null}`. Hàm trả về `calls` dạng `[{method, url, body}]`.
- `tests/helpers/renderApp.jsx`: `renderApp({ storage = {}, hash = '#/' })` đặt localStorage, `window.location.hash = hash`, `render(<App/>)`.

**Test viết trước:** `frontend-react/tests/login.test.jsx` (port `tests/frontend/login.test.js`)
- `no token at #/ shows login page`: có heading `Đăng Nhập Hệ Thống`, hash `#/login`.
- `login success stores token and role and goes to dashboard`: POST `/api/login` 200 `{token:'abc', role:'admin'}`. localStorage được set, hash `#/` (hoặc rỗng/`#/`). Body là `{username, password}`.
- `login 400 shows backend message`: `{message:'Sai tài khoản hoặc mật khẩu'}` hiện trong `.alert-danger`.
- `login error without message falls back to default`: `Sai tài khoản hoặc mật khẩu`.
- `login 429 shows rate-limit message`: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.`
- `network error shows Không thể kết nối đến máy chủ`.
- `already logged in visiting #/login goes to #/`.
- `toggle links switch between login and register`.
- `register sends role user and shows success`: body `{username,password,role:'user'}`, thấy text `Đăng ký thành công! Đang chuyển về đăng nhập...`. Dùng `vi.useFakeTimers({ shouldAdvanceTime: true })`, sau 1500 ms form login hiện lại.
- `register failure shows backend message`.

**Implementation:**
- `src/lib/authApi.js`: `postJson(path, body)` port từ `login.js` (`fetch('/api' + path)`, đọc `res.json()` trong try).
- `src/pages/LoginPage.jsx`: hai card login/register (class Bootstrap như `login.html`, CSS `.auth-card` chuyển vào `style.css`). Có token thì `<Navigate to="/" replace/>`.
- `src/components/RequireAuth.jsx`: `getToken() ? children : <Navigate to="/login" replace/>`.
- `src/App.jsx`: `<HashRouter><Routes>`: `/login` là `LoginPage`, `/` là `<RequireAuth><DashboardPage/></RequireAuth>`, `*` là `<Navigate to="/"/>`.
- `src/pages/DashboardPage.jsx`: tạm thời chỉ render tiêu đề `Giám sát Tủ Rack Server - Node 01`.

**Kiểm tra:** pass. **Commit:** `feat(react): hash router, auth guard and login/register page`

---

## Task 6: Header (role, logout, device badge polling) [logic]

**Test viết trước:** `frontend-react/tests/header.test.jsx`
- `role label shows Quản trị viên for admin` / `Người dùng for user` (`#userRole`).
- `logout clears session and navigates to login`: click `#logoutBtn`, token/role thành null, hash `#/login`.
- Bảng `badge online|offline|unknown` (như `dashboard.test.js:126`): `GET /api/device/status` trả `{status, since:null, events:[]}`. Dùng `await waitFor`, kiểm tra text và class của `#deviceBadge`.
- `badge shows unknown on 500`.
- `badge is "Đang tải..." before response`.
- `device status polled every 15000 ms`: `vi.useFakeTimers()`, render, `await vi.advanceTimersByTimeAsync(15000)`, đếm thấy 2 lần gọi `/api/device/status`. Export `DEVICE_POLL_MS === 15000`.
- `polling stops on unmount`: unmount, advance 30000, số lần gọi không tăng.

**Implementation:**
- `src/hooks/useDeviceStatus.js`: `export const DEVICE_POLL_MS = 15000`. Hook gọi `apiFetch('/api/device/status')` ngay khi mount và sau đó mỗi 15 s. Trả `{ badge, data }` (`data` là body khi `ok`, ngược lại `null`; Task 15 dùng `data.events`). Cleanup bằng `clearInterval` và cờ `alive` để bỏ qua response về sau khi unmount.
- `src/components/Header.jsx`: markup như header trong `Frontend/index.html` (cùng class responsive). Props: `role`, `badge`, `modeInfo`, `mqttStatus`, `onLogout`. Badge dạng `<span id="deviceBadge" className={'badge text-nowrap ' + badge.cls}>`.
- `DashboardPage.jsx`: `role = getRole()`, `ROLE_LABELS`, logout (`clearSession(); navigate('/login')`), `modeInfo` tạm là `MODE_BADGE_UNKNOWN`.

**Kiểm tra:** pass. **Commit:** `feat(react): header with role, logout and polled device badge`

---

## Task 7: MQTT realtime cards + stale note [logic]

**Mock (thêm vào `tests/setup.js`):**
```js
vi.mock('mqtt', async () => ({ default: (await import('./helpers/mqttMock.js')).mqttMock }));
```
`tests/helpers/mqttMock.js`: `mqttMock = { connect: vi.fn(), clients: [], reset() }`. `connect(url, opts)` tạo client có `on(ev, fn)` (lưu handler), `emit(ev, ...args)`, `subscribe: vi.fn()`, `end: vi.fn()`, đẩy vào `clients` rồi trả về. Gọi `reset()` trong `beforeEach` của setup. Mỗi test tự đặt `window.RACK_CONFIG = { mqttUrl:'wss://example.test/mqtt', mqttUsername:'u', mqttPassword:'p', telemetryTopic:'rack01/telemetry' }` (setup xoá giá trị này trong afterEach). Khi `emit` làm đổi state thì bọc trong `act()`.

**Test viết trước:** `frontend-react/tests/realtime.test.jsx` (port `config.test.js`, `dashboard.test.js`, `hardening.test.js` phần MQTT/stale, `sensor-error.test.js:43`)
- `connects with RACK_CONFIG values`: `connect` nhận `(mqttUrl, {username, password, clean:true})`, `clientId` bắt đầu bằng `web_dashboard_`. Sau `emit('connect')` thì `subscribe('rack01/telemetry')` và `#mqttStatus` = `Đã kết nối MQTT`.
- `missing config shows error and does not connect`: `Thiếu cấu hình MQTT (Frontend/config.js)`, `connect` không được gọi.
- `mqttStatus reflects reconnect/offline/close/error`: lần lượt `Đang kết nối lại MQTT...`, `Mất kết nối MQTT`, `Mất kết nối MQTT`, `Lỗi kết nối MQTT`.
- `mqtt.connect throwing shows Không khởi tạo được MQTT and badge still fetched`.
- `no token does not connect MQTT`.
- `cards show -- placeholders`: `-- °C`, `-- %`, `--`.
- `telemetry updates cards with one decimal`: 30.04 thành `30.0 °C`, 48.79999924 thành `48.8 %`, `An toàn` có class `text-success`.
- `water leak true shows CẢNH BÁO RÒ NƯỚC with alert-text`.
- `ignores invalid payloads and other topics`: card không đổi.
- `sensor-error packet shows Lỗi cảm biến on temp and hum, no level classes, leak updated`.
- `stale note appears on offline/close only after a reading, hides on next telemetry` (`#staleNote` có hoặc không có class `d-none`).
- `stale note appears when device badge becomes offline` (fetch status `offline` sau khi đã có reading).
- `stale note stays hidden when no reading has ever been shown`.
- `client.end called on unmount`.

**Implementation:**
- `src/lib/rackConfig.js`: `getRackConfig()` trả `window.RACK_CONFIG` hoặc `null`. `DEFAULT_TELEMETRY_TOPIC = 'rack01/telemetry'`.
- `src/lib/mqttClient.js`: `import mqtt from 'mqtt'; export const connectMqtt = (url, opts) => mqtt.connect(url, opts);` (chỉ file này import `mqtt`).
- `src/hooks/useTelemetry.js({ enabled, onReading, onDisconnect })`: port `connectMqtt()` cũ. Giữ state `statusText`, có try/catch cho `MQTT_INIT_FAIL_MSG`. Lọc theo topic, dùng `parseTelemetry(String(message))`. Giữ callback qua `useRef` để effect chỉ chạy một lần. Cleanup gọi `client.end(true)`.
- `src/components/MetricCards.jsx`: props `reading`, `rules`. Tính text/class giống `applyTelemetry` + `applyLevels`; `currentWater` className là `alert-text` / `text-success` / `text-muted`.
- `DashboardPage.jsx`: state `lastReading`, `staleFlag`. `onReading` đặt reading và `staleFlag=false`. `onDisconnect` đặt `staleFlag=true`. Một `useEffect` trên `badge`: badge offline thì `staleFlag=true`. Note `#staleNote` hiện khi `staleFlag && lastReading`.

**Kiểm tra:** pass. **Commit:** `feat(react): realtime MQTT cards, connection status and stale note`

---

## Task 8: Rules: tô màu ngưỡng, mode badge, card admin [logic nặng]

**Test viết trước:** `frontend-react/tests/rules.test.jsx` (port `rules.test.js`, `hardening.test.js:14-56`, `control.test.js:224-277`)
- `card colour follows rules after telemetry`: rules `{fan:30, critical:40, hum:70, mode:'auto'}`. Temp 35 cho `text-warning`, 41 cho `text-danger`, hum 71 cho `text-danger`.
- `rules arriving after a reading recolour the last reading` (fetch rules dùng promise resolve thủ công).
- `failed rules request leaves colours normal`.
- `loading rules after a sensor error keeps Lỗi cảm biến`.
- `mode badge Tự động (bg-info) / Thủ công (bg-warning) / chưa rõ (bg-secondary) on failure`.
- `rules card hidden for role user` (không render `#rulesCard`).
- `admin sees form filled from GET /api/rules` (3 số, 4 switch, select mode).
- `save disabled until rules loaded; load failure shows Không tải được cấu hình, tải lại trang để thử lại and no PUT`.
- `save sends PUT with numbers and booleans only`: body `toEqual` đúng 8 key, kiểu number/boolean/string mode.
- `client blocks fan >= critical without request`: `<li>` `Ngưỡng bật quạt phải nhỏ hơn ngưỡng nguy hiểm`.
- `validateRuleForm checks range and finiteness` (unit: NaN, -1, 101, ô trống).
- `400 shows server errors list` (`errors[]` thành các `<li>`; không có errors thì dùng `message`; không có cả hai thì message mặc định).
- `403 shows Cần quyền Admin`. `500 shows Không lưu được cấu hình, thử lại sau`.
- `success shows Đã lưu cấu hình, updates mode badge and colours`.
- `save button disabled while PUT pending`.
- `no hard-coded 33 in src`: đọc đệ quy mọi file `src/**/*.{js,jsx}`, không khớp `/\b33\b/`.

**Implementation:**
- `src/lib/rules.js`: `THRESHOLD_FIELDS`, `SWITCH_FIELDS`, `validateRuleForm` (copy), `rulesToForm(rules)` cho ra `{thresholds as strings, switches, mode}`, `formToPayload(form)` (ô trống thành `NaN`), `serverErrorList(data, fallback)` (lọc chuỗi `errors[]`, sau đó `message`, sau đó fallback). Export `MODE_BADGES`, `MODE_BADGE_UNKNOWN`, `modeBadgeFor(rules)`.
- `src/hooks/useRules.js`: `{ rules, loaded, loadFailed, reload, setRules }`. Gọi `reload()` khi mount. Lỗi giữ `rules` cũ (`loadFailed=true` chỉ khi chưa load lần nào).
- `src/components/RulesCard.jsx`: controlled form giống markup cũ. `#rulesMsg` render `alert alert-success|danger`, hoặc danh sách `<ul class="mb-0"><li>`. Khi `loaded` chuyển từ false sang true thì fill form và xoá thông báo load-fail.
- `DashboardPage.jsx`: truyền `rules` cho `MetricCards`, `modeBadgeFor(rules)` cho Header. Chỉ render `RulesCard` khi `role==='admin'`.

**Kiểm tra:** pass. **Commit:** `feat(react): threshold colours, mode badge and admin rules card`

---

## Task 9: Control card admin [logic]

**Test viết trước:** `frontend-react/tests/control.test.jsx` (port `control.test.js`, `hardening.test.js:143`)
- `control card not rendered for user`. `admin sees defaults OFF/OFF`.
- `sends both fan and alarm`: body `{fan:'ON', alarm:'OFF'}` sau khi đổi select.
- `200 shows Lệnh gần nhất: quạt ON, còi OFF (cmd_id 7)` từ response; `#controlMsg` rỗng.
- `409 shows auto-mode message and re-fetches /api/rules` (số lần gọi GET rules tăng lên 2).
- `503 MQTT message`, `403 Cần quyền Admin`, `400 errors joined by "; " or message`, `500 and network failure generic`.
- `200 without cmd_id treated as failure (generic)`.
- `button disabled while sending and re-enabled after`.
- `no relay state text before any response`: `#lastCmd` = `Chưa gửi lệnh nào trong phiên này`, DOM không có chữ `đang bật`.

**Implementation:** `src/lib/control.js` (`CONTROL_MSGS`, `controlErrorText(res)` dùng `serverErrorList`). `src/components/ControlCard.jsx` (props `onConflict` = `rules.reload`). Render trong `DashboardPage` khi admin.

**Kiểm tra:** pass. **Commit:** `feat(react): admin control card with 409/503 handling`

---

## Task 10: Biểu đồ lịch sử + zoom [logic nặng]

**Mock (thêm vào `tests/setup.js`):**
```js
vi.mock('chartjs-plugin-zoom', () => ({ default: { id: 'zoom' } }));
vi.mock('react-chartjs-2', async () => ({ Line: (await import('./helpers/chartMock.jsx')).Line }));
```
`tests/helpers/chartMock.jsx`: `chartState = { props: null, resetZoom: vi.fn(), reset() }`. `Line = forwardRef((props, ref) => { chartState.props = props; useImperativeHandle(ref, () => (chartState.resetZoom ? { resetZoom: chartState.resetZoom } : {})); return <canvas data-testid="history-chart" />; })`.

**Test viết trước:** `frontend-react/tests/history.test.jsx` (port `history.test.js`, `zoom.test.js`, `dashboard.test.js:109,204,221`, `sensor-error.test.js:178`)
- `range buttons with Vietnamese text, Realtime active`.
- `chart keeps last 20 realtime points` (25 lần emit, độ dài 20, `datasets[0].data[19] === 44`).
- `sensor-error packet does not add chart point`.
- `click 1h fetches /api/history?range=1h`: labels dài 2, temps `[25,26]`, hums `[50.1,51]`, `#historyMsg` rỗng.
- `active button gets class active` (chỉ một nút).
- `labels use Vietnam time` (1h chứa `07:00`; 24h chứa `07:00` và `17`).
- `history mode ignores live points for chart but updates cards`.
- `back to realtime clears chart and resumes appending`.
- `clicking Realtime while already realtime keeps points`.
- `empty history shows Chưa có dữ liệu trong khoảng này`. `all rows invalid shows empty message`. `row with null temperature skipped`.
- `400/500/network shows Không tải được lịch sử and empties chart`.
- `message cleared on success and on realtime`.
- `stale response ignored (latest click wins)` và `stale response does not draw after switching to realtime` (dùng route trả promise resolve thủ công).
- `historyMsg is a block element` (có class `d-block`).
- `chart options`: `scales.y.suggestedMin 20 / suggestedMax 50`, không có `min`/`max`. `y1.min 0 / max 100`. Cả hai dataset có `cubicInterpolationMode 'monotone'`. `plugins.zoom.zoom.wheel.enabled === true`, `zoom.mode 'x'`, `pan {enabled:true, mode:'x'}`, `limits.x.minRange 3`.
- `switching range resets zoom` (`resetZoom` được gọi ít nhất 1 lần).
- `double-click on chart resets zoom` (`fireEvent.doubleClick` lên wrapper `.chart-box`).
- `works when resetZoom missing` (`chartState.resetZoom = null`; click range không throw).
- `hint text about wheel zoom present`.

**Implementation:**
- `src/lib/chartSetup.js`: `ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, zoomPlugin)`. Export `buildChartOptions()` và `datasetStyles` (copy từ `createChart()` cũ).
- `src/lib/history.js`: `HISTORY_RANGES`, `MAX_POINTS = 20`, `rowsToSeries(range, rows)` cho ra `{labels, temps, hums, rows: validRows}` (1h dùng `formatVnTime`, còn lại `formatVnDateTime`; số làm tròn 1 chữ số). `appendPoint(series, reading, now)` là hàm bất biến và cắt còn 20 điểm.
- `src/components/HistoryPanel.jsx`: state `range`, `series`, `msg`. `requestIdRef` chống response cũ. `chartRef` + `resetZoom = () => chartRef.current?.resetZoom?.()`. Nhận `liveReading` qua prop và append trong `useEffect([liveReading])` khi `range==='realtime'` và không có `sensor_error`. Chỉ append khi reading là object mới (dùng `seq` tăng dần do Dashboard gán, để hai reading giống hệt nhau vẫn được thêm).
- `DashboardPage.jsx`: gán `seq` tăng dần cho mỗi reading, render `HistoryPanel`.

**Kiểm tra:** pass. **Commit:** `feat(react): history chart with ranges, realtime buffer and zoom reset`

---

## Task 11: Responsive + kiểm tra tĩnh "không có dữ liệu giả" [mechanical]

**Test viết trước:** `frontend-react/tests/static.test.jsx`
- `no fake data leftovers in src`: gộp nội dung mọi file trong `src/` + `index.html`, không khớp `/generateFakeData|toggleDevice|Mock data|Math\.random\(\)\s*\*/`.
- `no hard-coded credentials in src`: không khớp `/mqttPassword\s*:\s*['"]/` và `/broker\.emqx\.io/`.
- `chart height from .chart-box class, no inline height` (render dashboard; `.chart-box` tồn tại, `style.height` rỗng).
- `header status group wraps` (có class `flex-wrap`).
- `index.html has viewport meta`.

**Implementation:** chỉnh markup nếu test fail. Đổi `bg-light` trên body thành class `bg-body-tertiary` trên wrapper (chuẩn bị cho dark mode).
**Kiểm tra:** pass. **Commit:** `test(react): responsive layout and no-fake-data checks`

**Mốc parity:** sau Task 11, chạy `npm run test:react` và `npm test` (đều xanh). Chạy tay `npm start` (backend) rồi `npm --prefix frontend-react run dev`, mở `http://localhost:5173/#/login`, đi qua checklist ở mục Kiểm tra cuối.

---

## Task 12: Toast cho lỗi API [logic]

**Test viết trước:** `frontend-react/tests/toast.test.jsx`
- `network failure on device status shows toast Không kết nối được máy chủ` (route `reject`); toast có `role="alert"` nằm trong `.toast-container`.
- `5xx shows toast Máy chủ gặp lỗi, thử lại sau`.
- `4xx (400/403/409) does not toast` (thông báo inline vẫn giữ như cũ).
- `same text is not stacked twice while visible` (2 lần poll lỗi chỉ ra 1 toast).
- `toast auto-dismisses after 5000 ms` (fake timers) và `close button dismisses`.

**Implementation:** `src/components/ToastProvider.jsx` (context `notify(kind, text)`, dedupe theo text, `setTimeout` 5000, markup Bootstrap `toast show` không cần JS của Bootstrap, nằm trong `toast-container position-fixed bottom-0 end-0 p-3`). Bọc ở `App.jsx`; trong provider gọi `setApiErrorHandler(notify)` trong effect và gỡ khi cleanup. Trong `apiFetch.js`: status 0 thì `errorHandler?.('danger', 'Không kết nối được máy chủ')`; `>=500` thì `errorHandler?.('danger', 'Máy chủ gặp lỗi, thử lại sau')`.
**Commit:** `feat(react): toast notifications for network and server errors`

---

## Task 13: Xuất CSV lịch sử đã tải [logic]

**Test viết trước:** `frontend-react/tests/csv.test.jsx`
- Unit `historyToCsv(rows)`: bắt đầu bằng `'﻿'`. Header là `timestamp,thoi_gian_vn,temperature,humidity,water_leak`. Một dòng chứa `2026-11-17T00:00:00.000Z`, giờ VN chứa `07:00:00`, `25`, `50.1`, `false`. Ngắt dòng `\r\n`. Ô có `,` hoặc `"` thì được bọc ngoặc kép và nhân đôi `"`.
- `Xuất CSV button disabled in realtime and when history empty/error`.
- `click after 1h load downloads CSV`: stub `URL.createObjectURL = vi.fn(() => 'blob:x')`, `URL.revokeObjectURL = vi.fn()`. `createObjectURL` được gọi với một `Blob` có type `text/csv;charset=utf-8`. Tên file của anchor khớp `/^rack01-history-1h-\d{8}-\d{4}\.csv$/`.

**Implementation:** `src/lib/csv.js` (`historyToCsv`, `formatVnFull` = `toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh', hour12:false})`, `csvFileName(range, now)`). Thêm nút `btn btn-outline-primary btn-sm` "Xuất CSV" vào `HistoryPanel`, dùng `series.rows` (chỉ các dòng hợp lệ đã vẽ).
**Commit:** `feat(react): export loaded history as CSV`

---

## Task 14: Dark mode [mechanical]

**Test viết trước:** `frontend-react/tests/theme.test.jsx`
- `default theme is light`: `document.documentElement.getAttribute('data-bs-theme') === 'light'`.
- `toggle switches to dark and persists in localStorage theme`; nút có `aria-pressed="true"`, text `Giao diện sáng`.
- `stored dark theme applied on start` (`applyTheme(getStoredTheme())` trước khi render).
- `invalid stored value falls back to light`.

**Implementation:** `src/lib/theme.js` (`THEME_KEY='theme'`, `getStoredTheme`, `applyTheme`, `storeTheme`). `src/components/ThemeToggle.jsx` đặt trong Header và trang Login. `main.jsx` gọi `applyTheme(getStoredTheme())` trước `createRoot`. Trong `buildChartOptions(theme)`, khi dark thì đổi màu tick/grid (`#adb5bd`, `rgba(255,255,255,0.1)`) và thêm test cho nhánh này.
**Commit:** `feat(react): dark mode toggle persisted in localStorage`

---

## Task 15: Panel sự kiện online/offline [logic]

(Đã xác nhận: `Backend/controllers/deviceController.js` trả `events: [{status, at, offline_duration_ms}]`, tối đa 10, mới nhất trước.)

**Test viết trước:** `frontend-react/tests/events.test.jsx`
- `renders events newest first with Vietnam time`: 2 event; `li` đầu là `Trực tuyến trở lại sau 5 phút 3 giây` (offline_duration_ms 303000) và chứa `07:00`; `li` sau là `Mất kết nối`, class badge `bg-danger`.
- `empty events shows Chưa có sự kiện`.
- `events missing (old backend) hides panel`.
- `no extra request`: chỉ dùng chung dữ liệu từ poll `/api/device/status` (số lần gọi không tăng do panel).
- Unit `formatDuration`: 45000 cho `45 giây`; 303000 cho `5 phút 3 giây`; 7380000 cho `2 giờ 3 phút`; `null` cho `''`.

**Implementation:** `src/lib/format.js` thêm `formatDuration`. `src/components/DeviceEvents.jsx` (card `Lịch sử kết nối thiết bị`, `list-group`). `DashboardPage` truyền `data?.events` từ `useDeviceStatus`. Hiện cho mọi role.
**Commit:** `feat(react): device online/offline events panel`

---

## Task 16: Build và commit `dist/` [mechanical]

**Test viết trước:** `frontend-react/tests/dist.test.js` (`describe.skipIf(!existsSync('dist/index.html'))`)
- `dist/index.html keeps classic config.js script before module bundle`.
- `dist has no config.js`.
- `asset paths are relative` (chứa `./assets/`).

**Bước:** `npm --prefix frontend-react run build` (Vite cảnh báo `<script src="config.js"> can't be bundled without type="module"`; như vậy là đúng ý). Chạy `npm run test:react` (test dist bây giờ chạy và pass). Chạy tay: `FRONTEND_DIR=frontend-react/dist npm start`, mở `http://localhost:3000/#/login`, kiểm tra `GET /config.js` trả 200 (lấy dự phòng từ `Frontend/config.js`) và dashboard nhận được MQTT. `git add frontend-react/dist`.
**Commit:** `chore(react): commit production build in frontend-react/dist`
**Quy tắc:** mọi thay đổi trong `src/` về sau phải build lại và commit lại `dist/` trong cùng PR.

---

## Task 17: Tài liệu deploy + README [mechanical]

- `docs/deploy.md`: thêm mục `## 10c. Chuyển sang giao diện React (frontend-react/dist)`:
  1. Merge PR vào `master`, rồi trên server chạy `git pull && npm install --omit=dev` (server không cần build; `dist/` đã có trong repo).
  2. `sudo nano /etc/rack-monitor/env`, thêm dòng `FRONTEND_DIR=frontend-react/dist`.
  3. `sudo systemctl restart rack-monitor`.
  4. `config.js`: không cần chép. Backend tự trả `Frontend/config.js` khi `dist/` không có file này. Giữ nguyên `Frontend/config.js` trên server.
  5. Kiểm tra: mở `https://<domain>/#/login`, đăng nhập, có số realtime; `curl -I https://<domain>/config.js` trả 200.
  6. Rollback: xoá dòng `FRONTEND_DIR`, restart (về `Frontend/` cũ).

  Thêm vào bảng lỗi thường gặp (mục 12) dòng: "Trang trắng sau khi chuyển React: kiểm tra `frontend-react/dist/index.html` có trên server và `FRONTEND_DIR` viết đúng."
- `README.md`: trong "Cấu trúc thư mục" thêm `frontend-react/`. Thêm mục ngắn "Frontend React": `npm --prefix frontend-react install`, `npm --prefix frontend-react run dev` (proxy `/api` và `/config.js` tới :3000), `npm run test:react`, `npm --prefix frontend-react run build` rồi commit `dist/`.
**Commit:** `docs: deploy and run the React frontend`

---

## Task 18: Cập nhật spec + HANDOFF [mechanical]

- `docs/superpowers/specs/2026-11-17-frontend-tuan-design.md`: thêm mục `## Cập nhật 2026-11-26: chuyển sang React`. Ghi rằng non-goal "No React migration" được thay bằng quyết định áp dụng Vite + React trong `frontend-react/` song song với `Frontend/`, kèm lý do, `FRONTEND_DIR`, và các tính năng thêm. Không xoá nội dung cũ.
- Tạo `HANDOFF.md` ở root: trạng thái (task nào xong), cách chạy/test, cách bật trên EC2 (trỏ tới deploy.md 10c), các test cũ không port và lý do (thiếu thư viện CDN), rủi ro còn mở, việc tiếp theo (gỡ `Frontend/` sau khi demo ổn, chưa làm).
**Commit:** `docs: record React adoption and handoff notes`

---

## Kiểm tra cuối

- `npm test` (root, Mongo chạy): xanh, nhiều hơn đúng số test backend mới.
- `npm run test:react`: xanh.
- `git status` sạch; `git ls-files | grep -E 'config\.js$'` chỉ ra `Frontend/config.example.js` (không có `config.js` thật).
- Chạy tay, bản dist qua `FRONTEND_DIR`, trên Chrome desktop và màn hẹp 375px:
  - login sai 6 lần thì thấy thông báo 429;
  - token hỏng thì 401 đưa về `#/login`;
  - badge đổi theo trạng thái thiết bị;
  - có số realtime;
  - nút 1h/24h/7d, zoom, double-click reset;
  - admin thấy rules và control (chỉ thử trên backend local, **không đụng production**);
  - role user không thấy hai card đó;
  - toast khi tắt backend;
  - CSV mở được bằng Excel với tiếng Việt đúng;
  - dark mode còn sau khi reload;
  - có panel sự kiện;
  - console không có lỗi.

## Rủi ro / cần để ý

- **`mqtt` 5.10.1 với Vite:** gói có bản build cho trình duyệt qua điều kiện `browser`. Nếu `vite build` báo thiếu module Node (`buffer`, `net`...), sửa duy nhất `src/lib/mqttClient.js` thành `import mqtt from 'mqtt/dist/mqtt.esm.js'` và đổi đường dẫn `vi.mock` tương ứng.
- **`vi.mock` trong `setupFiles`:** áp dụng cho mọi file test. Nếu một test cần mock khác, dùng `vi.mocked(...).mockImplementation` thay vì mock lại.
- **StrictMode chạy effect hai lần khi dev:** sẽ thấy 2 kết nối MQTT hoặc 2 fetch trong dev; cleanup phải gọi `client.end` và `clearInterval`. Test render không có StrictMode.
- **Fake timers + RTL:** dùng `vi.advanceTimersByTimeAsync` và `fireEvent`. Dùng `userEvent` thì phải truyền `advanceTimers: vi.advanceTimersByTime`. Gọi `vi.useRealTimers()` trong afterEach.
- **ICU / timezone:** Node 24 có đủ ICU; chỉ kiểm tra bằng `includes('07:00')`, không so sánh nguyên chuỗi.
- **`dist/` lệch với `src/`:** người review phải kiểm tra `dist/` đã build lại. Commit `dist/` riêng cuối mỗi PR.
- **`config.js` công khai:** giữ nguyên như hiện nay; route dự phòng chỉ trả đúng một file `config.js` (có test 404 cho file khác).
- **Màu trong dark mode:** `bg-light` hay `text-muted` cũ có thể bị chói. Chỉ dùng class tự đổi theo theme (`bg-body-tertiary`, `text-body-secondary`) trong code mới.
