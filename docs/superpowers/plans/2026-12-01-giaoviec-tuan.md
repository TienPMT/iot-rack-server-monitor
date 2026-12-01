# Kế hoạch: Giao việc Tuấn trước buổi bảo vệ 3/12

> Lưu tại `docs/superpowers/plans/2026-12-01-giaoviec-tuan.md`, commit chung với bước 2. Người thực hiện làm theo từng bước, đúng thứ tự, không tự thiết kế lại.

**Mục tiêu:** sửa validate đăng nhập/đăng ký (mục 2); làm 5 nâng cấp b1-b5 trên bản thiết kế #33; gộp e2e #32 vào cuối chuỗi; cập nhật ghi chú gửi nhóm trên desktop. Mục 4 (bảng giấy phép) đã xong ở PR #34. Mỗi bước là một nhánh và một PR xếp chồng.

**Quy tắc:**
- Mỗi bước một nhánh, cắt từ nhánh của bước trước; base của PR là nhánh trước.
- Được `git push -u origin <nhánh>`.
- Không merge PR, không force, không rebase, không `reset --hard`.
- Không commit `config.js`, `.env` hay thông tin broker.
- Sửa gì trong `frontend-react/src` hoặc `index.html` thì build lại và commit `frontend-react/dist` trong **cùng commit**.

**Node:** máy đang chạy v24.19.0 nên không cần `NODE_OPTIONS`. Nếu `node -v` ra ≥ 25 thì đặt `NODE_OPTIONS=--no-experimental-webstorage` trước mọi lệnh vitest.

**Lệnh dùng chung** (gọi là "kiểm tra chuẩn"):
```bash
npm run test:react                                  # từ thư mục gốc repo đang làm
npm --prefix frontend-react run build
git add -A frontend-react/dist                      # -A để stage cả file hash cũ bị xoá
```
Sau mỗi commit chạy `npm --prefix frontend-react run build && git diff --exit-code frontend-react/dist`. Lệnh này phải không ra diff, tức là dist đã khớp với src.

**PR:** viết body vào `C:\Users\Yameow\AppData\Local\Temp\claude\042d5885985f1904\230a5b6c-dd25-4de6-abee-8a704736f1fb\scratchpad\pr-<NN>.md` theo các mục: Mục tiêu / Thay đổi / Kiểm thử (lệnh + "X passed, 0 failed") / Ghi chú (đã build lại dist). Thêm dòng attribution nếu system-reminder yêu cầu. Rồi chạy:
```bash
gh pr create --base <base> --head <nhánh> --title "<tiêu đề tiếng Việt>" --body-file "<file trên>"
```

**Chuỗi nhánh:**

| Bước | Nhánh | Cắt từ | Base PR | Thư mục làm việc |
|---|---|---|---|---|
| 3 (XONG, PR #34) | `docs/react-23-licenses` | `fix/react-19-audit` | `fix/react-19-audit` | repo chính |
| 2 | `fix/react-22-auth-validation` | `docs/react-23-licenses` | `docs/react-23-licenses` | `D:\Documents\Homework\IOT\iot-rack-server-monitor` |
| 4-5 | `feat/react-24-latency-card` | `feat/react-21-iot-ui`, rồi merge 22 vào | `feat/react-21-iot-ui` | `...\.claude\worktrees\agent-a23b3502779d902fd` |
| 6 | `feat/react-25-alerts` | 24 | 24 | worktree #33 |
| 7 | `feat/react-26-pwa` | 25 | 25 | worktree #33 |
| 8 | `feat/react-27-chart-gaps` | 26 | 26 | worktree #33 |
| 9 | `feat/react-28-polish` | 27 | 27 | worktree #33 |
| 10 | `test/react-29-e2e-sync` | 28, rồi merge `test/react-20-e2e` vào | 28 | `...\.claude\worktrees\agent-ace4641e4cd0e7ee1` |

**Về #32 (`test/react-20-e2e`):** **có** làm nhánh merge riêng, đặt ở cuối chuỗi (bước 10), thay vì merge ngược vào #32. Lý do:
- #32 tách nhánh từ 19-audit nên đang nằm ngoài chuỗi. Nếu không gộp vào, Trí phải merge hai nhánh.
- Gộp ở cuối thì nhánh đỉnh `test/react-29-e2e-sync` chứa toàn bộ #12-#30, #32, #33, #34 và 22-28. Trí chỉ cần merge một nhánh đó vào master.
- e2e được chạy trên giao diện cuối cùng.
- PR #32 giữ nguyên, không sửa.

---

## Bước 1: (bỏ) Kế hoạch được commit chung trong bước 2

## Bước 2: Mục 2, validate đăng nhập/đăng ký (executor)

**Chuẩn bị** (repo chính):
1. `git status --short`: chỉ được có `.claude/`. Nếu có thứ khác thì dừng lại và báo.
2. `git fetch && git checkout docs/react-23-licenses && git pull --ff-only`, sau đó `npm ci` và `npm --prefix frontend-react ci`.
3. `git checkout -b fix/react-22-auth-validation`
4. Lưu kế hoạch này vào `docs/superpowers/plans/2026-12-01-giaoviec-tuan.md` (commit cùng commit code ở cuối bước).

**File:**
- Tạo mới `frontend-react/src/lib/credentials.js`
- Sửa `frontend-react/src/lib/authApi.js`, `frontend-react/src/pages/LoginPage.jsx`, `frontend-react/tests/helpers/fetchMock.js`, `frontend-react/tests/login.test.jsx`
- Test mới: `frontend-react/tests/credentials.test.js`, `frontend-react/tests/login-validation.test.jsx`
- **Không** sửa `style.css`, chỉ dùng class Bootstrap. Việc này để tránh xung đột khi merge ở bước 4.

**2a. Mở rộng `fetchMock` (giữ tương thích ngược):**
- Route nhận thêm `headers: {Name: value}`.
- Response trả thêm `headers: { get: (n) => <tra không phân biệt hoa thường> ?? null }`.
- `calls.push` lưu thêm `headers: init.headers`.

**2b. Viết test trước. Chạy `cd frontend-react && npx vitest run tests/credentials.test.js tests/login-validation.test.jsx tests/login.test.jsx`, phải thấy FAIL.**

`credentials.test.js`:
- `constants match backend`: dùng `createRequire(import.meta.url)('../../Backend/utils/credentialValidator.js')`. So sánh `USERNAME_MIN/MAX/PASSWORD_MIN` bằng nhau.
- `register messages equal backend messages`: với các input `('ab','12345678')`, `('a'.repeat(33),'12345678')`, `('abc','1234567')`, lỗi đầu tiên của `validateRegisterForm` phải bằng `validateRegistration` của backend.
- `boundaries pass`: `('abc','12345678','12345678')` và `('a'.repeat(32), …)` trả `{}`.
- `confirm mismatch`: `confirm` = `'Mật khẩu nhập lại không khớp'`.
- `login only requires non-empty`: `validateLoginForm({username:'admin',password:'pw'})` trả `{}`. Rỗng thì `'Vui lòng nhập tài khoản'` / `'Vui lòng nhập mật khẩu'`.
- `retryAfterMinutes`: `'600'`→10, `'61'`→2, `'30'`→1, `null`/`'abc'`/`'0'`→`null`.
- `rateLimitMessage`: `(10)` → `'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 10 phút.'`; `(null)` → `'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.'`

`login-validation.test.jsx` (dùng `installFetch`, `renderApp({hash:'#/login'})`, `userEvent`; route dạng function trả Promise do test tự resolve):
- `login double click sends one request and shows "Đang xử lý..."`: bấm hai lần → đúng 1 call `/api/login`; nút `toBeDisabled()` với text `Đang xử lý...` và `aria-busy="true"`. Resolve 401 → nút bật lại với text `Đăng Nhập`.
- `register double click sends one request; success not overwritten`: route `/api/register` trả 201 (deferred). Bấm hai lần → 1 call. Sau resolve, `#registerMsg` có text bắt đầu `Đăng ký thành công!`, nút vẫn disabled.
- `login empty fields show inline errors, no request`: dưới ô hiện text lỗi, 0 call.
- `login short password is still sent`: `'admin'`/`'pw'` → 1 call.
- `register invalid username/password shows error under input, no request` (`it.each` 2 ký tự, 33 ký tự, mật khẩu 7 ký tự): text lỗi nằm trong `#regUsernameError` hoặc `#regPasswordError`, input có `aria-invalid="true"` và `aria-describedby` trỏ đúng id, 0 call.
- `register confirm mismatch blocks submit`: `#regConfirmError` = `'Mật khẩu nhập lại không khớp'`, 0 call.
- `register valid sends username/password/role only`: `JSON.parse(body)` toEqual `{username:'abc',password:'12345678',role:'user'}`, không có trường confirm.
- `429 uses Retry-After minutes` (`it.each`): `600`→`…sau 10 phút.`, `61`→`…sau 2 phút.`, thiếu header → `…thử lại sau.`
- `error boxes have role=alert, success has role=status`.
- `network error re-enables the button` (route `{reject:true}`): hiện `Không thể kết nối đến máy chủ` và nút bật lại.

Trong `login.test.jsx`: test `login 429 shows rate-limit message` (mock không có header) đổi kỳ vọng thành `'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.'`

**2c. Cài đặt (tối thiểu):**
- `credentials.js`:
  - Hằng số kèm comment "khớp Backend/utils/credentialValidator.js".
  - `validateLoginForm`, `validateRegisterForm({username,password,confirm})` trả object lỗi theo field. Không trim, vì backend không trim.
  - `retryAfterMinutes(header)` = `Math.ceil(sec/60)` khi `sec>0` hữu hạn, ngược lại `null`.
  - `rateLimitMessage(min)`.
- `authApi.postJson`: trả thêm `retryAfter: res.headers?.get?.('Retry-After') ?? null`.
- `LoginPage`:
  - `busyRef` (chặn đồng bộ lần bấm thứ hai) cộng state `busy`.
  - `fieldErrors` theo từng form.
  - `<form noValidate>`, bỏ `required` để lỗi tự viết hiện ra.
  - Thêm ô `#regConfirm`, label "Nhập lại mật khẩu", `autoComplete="new-password"`.
  - Lỗi dưới ô: `<div id="xxxError" className="invalid-feedback d-block">`, input thêm class `is-invalid`.
  - Nút: `disabled={busy}`, `aria-busy`, text `Đang xử lý...` khi busy.
  - Đăng ký thành công thì giữ busy tới khi timer chuyển về form login, lúc đó mới reset.
  - Mọi nhánh lỗi và lỗi mạng đều gọi `finally` để reset busy, trừ trường hợp đăng ký thành công.
  - 429: `setLoginError(rateLimitMessage(retryAfterMinutes(res.retryAfter)))`.
  - `#loginError` và `#registerMsg` (khi danger) có `role="alert"`; khi success thì `role="status"`.
  - Đổi view thì xoá `fieldErrors`.

**2d.** Chạy lại test đến khi xanh (kể cả `readme.test.js` của #34), rồi chạy kiểm tra chuẩn.

**Commit** (gồm cả file kế hoạch): `fix(react): khoá nút, kiểm tra form, nhập lại mật khẩu, Retry-After cho đăng nhập/đăng ký`

**Push và PR** với base `docs/react-23-licenses`, tiêu đề `Bước 22: validate đăng nhập/đăng ký (mục 2)`. Ghi số test pass/fail vào body.

## Bước 3: Mục 4, README giấy phép (ĐÃ XONG)

PR #34, nhánh `docs/react-23-licenses`, có test `frontend-react/tests/readme.test.js`, 180/180 test pass. Không làm lại.

## Bước 4: Merge 22 vào nhánh #33 (executor)

Thư mục: worktree #33.
1. `git status --short` phải sạch.
2. `git checkout -b feat/react-24-latency-card feat/react-21-iot-ui`
3. `git merge --no-ff fix/react-22-auth-validation` (mang theo chuỗi tới #30, #34 và 22; có xung đột là bình thường).
4. Xử lý xung đột:
   - **`frontend-react/src/pages/LoginPage.jsx`:** chạy `git checkout --theirs frontend-react/src/pages/LoginPage.jsx`. Sau đó thay 2 dòng tiêu đề bằng khối của #33:
     - `<h3 className="text-center mb-4">Đăng Nhập Hệ Thống</h3>` thành `<div className="auth-plate"><h3 className="mb-0">Đăng Nhập Hệ Thống</h3><small>Giám sát Tủ Rack Server · Node 01</small></div>`
     - `<h3 className="text-center mb-4">Tạo Tài Khoản Mới</h3>` thành `<div className="auth-plate"><h3 className="mb-0">Tạo Tài Khoản Mới</h3><small>Tài khoản thường, chỉ xem số liệu</small></div>`
   - **`frontend-react/dist/**`:** chạy lần lượt:
     ```bash
     git rm -r -q --cached frontend-react/dist
     rm -rf frontend-react/dist
     npm --prefix frontend-react run build
     git add -A frontend-react/dist
     ```
   - **File khác bị xung đột** (không dự kiến có; `frontend-react/README.md` và `readme.test.js` là file mới nên không đụng nhau): giữ thay đổi của cả hai bên. Phải sửa tay thì ghi lại vào body PR.
5. `git diff --name-only --diff-filter=U` phải rỗng. Chạy `npm run test:react` toàn bộ phải xanh, gồm cả `iot-theme`/`iot-ui` (kiểm tra auth-plate), test login mới và `readme.test.js`.
6. `git commit --no-edit`. Merge commit này chứa dist đã build lại.

## Bước 5: b1, thẻ "Độ trễ lệnh" (executor), cùng nhánh 24

**File:** tạo `src/lib/latency.js`, `src/components/LatencyCard.jsx`, test `tests/latency.test.jsx`; sửa `src/pages/DashboardPage.jsx`.

**Test viết trước:**
- `formatMs`: `null`→`'--'`, `120`→`'120 ms'`, `1200`→`'1.20 s'`.
- `fetches /api/metrics/latency?range=24h with Bearer token`: kiểm tra `calls[i].headers.Authorization === 'Bearer t'`.
- `shows p50/p95/max/lost/count`: body `{range:'24h',count:15,avg:200,p50:120,p95:480,max:1200,lost:1}` → các id `#latP50` `'120 ms'`, `#latP95` `'480 ms'`, `#latMax` `'1.20 s'`, `#latLost` `'1'`, `#latCount` `'15'`.
- `count 0 shows "Chưa có lệnh nào trong 24 giờ"`.
- `count 0 with lost>0 also shows "· 2 lệnh không phản hồi"`.
- `500 shows "Không tải được số liệu độ trễ"`.
- `loading shows spinner role=status`.
- `refreshes every 60 s`: dùng `vi.useFakeTimers({shouldAdvanceTime:true})`; sau `advanceTimersByTime(60000)` phải có 2 call.

**Cài đặt:**
- `LatencyCard` gọi `apiFetch` khi mount và mỗi 60 s, có cờ alive.
- Tiêu đề "Độ trễ lệnh (24 giờ)". Hàng p50 / p95 / Lớn nhất / Mất / Số lệnh đo.
- Đặt ở cột phải, dưới `EventBoard`, cho mọi role (API chỉ cần token).
- Nếu các test dashboard khác vỡ vì route này trả 404 thì thêm route `GET /api/metrics/latency?range=24h` vào phần setup của test đó. **Không** nới lỏng assert.

**Kiểm tra chuẩn. Commit:** `feat(react): thẻ độ trễ lệnh 24 giờ (p50/p95/max/mất)`

**PR** base `feat/react-21-iot-ui`, tiêu đề `Bước 24: thẻ độ trễ lệnh (b1), gộp #34/#22 vào bản thiết kế`. Body ghi rõ commit đầu là merge 22 vào, dist được build lại trong merge commit.

## Bước 6: b2, cảnh báo nổi bật, Notification, bíp (executor)

`git checkout -b feat/react-25-alerts`

**File:**
- Sửa `src/lib/insights.js`, `src/lib/deviceBadge.js`, `src/components/AlertBanner.jsx`, `src/components/Header.jsx`, `src/pages/DashboardPage.jsx`
- Tạo `src/lib/notify.js`, `src/hooks/useCriticalNotifier.js`, `src/components/NotifyToggle.jsx`
- Test: `tests/notify.test.jsx`, cập nhật `tests/insights.test.js`

**Test viết trước:**
- `alertsFor` có tham số thứ 3 `device`:
  - `{offline:true}` → có `{level:'critical',key:'offline',text:'Thiết bị mất kết nối (offline)'}`.
  - `{stale:true,lastTelemetryAt}` → key `'stale'`, critical, text bắt đầu `'Mất dữ liệu từ thiết bị'`.
- `sensor error is critical`: sửa test cũ đang kỳ vọng `'warn'`. Lý do: file giao việc yêu cầu banner đỏ cho lỗi cảm biến.
- `deviceAlertState`: `{status:'offline'}` → `{offline:true,stale:false}`; `{telemetry_stale:true}` → `stale:true`; `null` → cả hai `false`.
- `newCritical`: `([], [leak])` → `[leak]`; `(['leak'], [leak])` → `[]`; alert `warn` không bao giờ được trả về.
- `Dashboard notifies once per transition`:
  - Stub `window.Notification` (class `vi.fn`, `permission='granted'`) và `window.AudioContext` (oscillator `start`/`stop`/`connect` là spy).
  - Phát 3 gói rò nước qua `mqttMock.clients[0].emit('message', TOPIC, Buffer.from(...))` (giống `realtime.test.jsx`) → `Notification` được gọi 1 lần, oscillator `start` 1 lần.
  - Một gói bình thường rồi rò nước lại → tổng 2 lần.
- `offline status shows red banner`: `/api/device/status` trả `{status:'offline'}` → `#alertBanner` có class `alert-danger` và text `Thiết bị mất kết nối`.
- `NotifyToggle`:
  - `permission='default'` → nút `Bật thông báo`, click gọi `requestPermission` đúng 1 lần, không gọi lúc mount.
  - `'granted'` → text `Đã bật thông báo`, nút disabled.
  - `'denied'` → `Thông báo bị chặn`.
  - Không có `window.Notification` → không render, không throw.
- `no AudioContext does not throw`.

**Cài đặt:**
- `alertsFor(reading, rules, device)`: offline/stale/sensor là `critical`; quạt/ẩm vẫn `warn`.
- Callback `onReading` của Dashboard vẫn gọi `alertsFor(reading, rules)` cho EventBoard, giữ nguyên hành vi cũ.
- Banner và notifier dùng `alertsFor(lastReading, rules, deviceAlertState(status.data))`. Nếu `reading` null mà device offline thì vẫn phải ra cảnh báo offline, nên sửa điều kiện `if (!reading) return []` cho đúng.
- `useCriticalNotifier(alerts)`: `prevRef` bắt đầu bằng `[]`. Mở trang khi đang nguy hiểm thì báo 1 lần.
- `notify.js`:
  - `showNotification(alerts)`: chỉ khi `permission==='granted'`; `tag:'rack-alert'`, `icon:'./icons/icon-192.png'`.
  - `beep()`: WebAudio 880 Hz, 200 ms, try/catch.
  - `unlockAudio()`: gọi trong click của NotifyToggle.
- `NotifyToggle` đặt trong Header.

**Kiểm tra chuẩn. Commit:** `feat(react): cảnh báo đỏ cho offline/mất dữ liệu/lỗi cảm biến, thông báo trình duyệt và bíp khi chuyển nguy hiểm`. PR base 24, tiêu đề `Bước 25: cảnh báo nổi bật và thông báo trình duyệt (b2)`. Body ghi: "thông báo trình duyệt khi tab mở, chưa phải push từ server".

## Bước 7: b3, PWA (executor)

`git checkout -b feat/react-26-pwa`

**File:**
- `frontend-react/public/manifest.webmanifest`
- `frontend-react/public/sw.js`
- `frontend-react/public/icons/icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`
- `frontend-react/scripts/make-icons.mjs`
- `src/lib/pwa.js`, sửa `src/main.jsx`, `frontend-react/index.html`
- Test `tests/pwa.test.js`, mở rộng `tests/dist.test.js`

**Tạo icon (không thêm dependency):**
- `make-icons.mjs` vẽ hình bằng các hình chữ nhật trên buffer RGBA, mã hoá PNG bằng `node:zlib` (deflate) cộng CRC32 tự viết.
- Hình: nền vuông `#1d3f8f`; 3 khối rack ngang `#f2c200` nằm trong vùng an toàn 80% ở giữa; mỗi khối có 1 chấm LED `#1d3f8f`.
- `icon.svg` vẽ đúng hình học đó.
- Chạy `node frontend-react/scripts/make-icons.mjs`, commit các file PNG. ffmpeg chỉ dùng dự phòng: `ffmpeg -i icon.svg -vf scale=512:512 icon-512.png`, nếu bản build có librsvg.

**Test viết trước:**
- `manifest is valid`: `name 'Giám sát Tủ Rack Server'`, `short_name 'Rack Monitor'`, `display 'standalone'`, `start_url './'`, `scope './'`, `theme_color '#1d3f8f'`, `lang 'vi'`. Có icon 192 và 512 PNG (512 có thêm bản `purpose 'maskable'`) và file tồn tại.
- `png icons have right size`: đọc byte 16-23 (IHDR): kích thước là 192×192 và 512×512.
- `sw.js caches only static`:
  - Nạp `sw.js` bằng `node:vm` với `self` giả (gom handler), `caches` và `fetch` giả.
  - Gửi `fetch` event, kiểm tra `respondWith` **không** được gọi cho: `/api/history`, `/api/metrics/latency`, `/config.js`, `/`, `/index.html`, request `mode:'navigate'`, POST `/assets/x.js`, `https://other.host/assets/x.js`, `/sw.js`, `/manifest.webmanifest`.
  - `respondWith` **được** gọi cho `/assets/index-abc.js`, `/assets/x.css`, `/icons/icon-192.png`.
- `sw activate deletes old caches`: `caches.keys` trả `['rack-static-v0','rack-static-v1']` → `delete('rack-static-v0')`.
- `registerServiceWorker`:
  - `{env:{PROD:false}}` → không gọi `register`.
  - `PROD:true` → sau event `load` gọi `register('./sw.js',{scope:'./'})`.
  - Không có `serviceWorker` → không throw.
  - `register` reject → không throw.
- `index.html has manifest/theme-color/icon links`, và vẫn có đúng `<script src="config.js"></script>` (test cũ giữ nguyên).
- `dist.test.js`: dist có `sw.js`, `manifest.webmanifest`, `icons/icon-192.png`, và `index.html` chứa `rel="manifest"`.

**Cài đặt `sw.js`:**
- Hằng `CACHE='rack-static-v1'`.
- `install`: `skipWaiting`. `activate`: xoá cache khác tên, rồi `clients.claim()`.
- `fetch`: chỉ xử lý khi GET, cùng origin và `pathname` khớp `/\/(assets|icons)\//`. Áp cache-first: lấy từ cache, không có thì gọi mạng và `put` vào cache.
- Không precache. File trong assets có hash nên không bao giờ cũ.

**Cài đặt `pwa.js`:** `registerServiceWorker({nav=navigator, env=import.meta.env, win=window}={})`. Gọi trong `main.jsx`.

**`index.html`** thêm:
- `<link rel="manifest" href="./manifest.webmanifest">`
- `<meta name="theme-color" content="#1d3f8f">`
- `<link rel="icon" type="image/svg+xml" href="./icons/icon.svg">`
- `<link rel="apple-touch-icon" href="./icons/icon-192.png">`

**Kiểm tra chuẩn.** Thêm một lần thử thủ công: `npm --prefix frontend-react run preview`, mở DevTools > Application > Manifest, không được có lỗi (vẫn cần Tuấn thử trên điện thoại).

**Commit:** `feat(react): PWA: manifest, icon, service worker chỉ cache file tĩnh`. PR base 25, tiêu đề `Bước 26: cài như ứng dụng (PWA, b3)`.

## Bước 8: b4, ngưỡng và khoảng trống trên biểu đồ (executor)

`git checkout -b feat/react-27-chart-gaps`

**File:** sửa `src/lib/history.js`, `src/lib/chartSetup.js`, `src/components/HistoryPanel.jsx`, `src/pages/DashboardPage.jsx`; test `tests/chart-gaps.test.jsx`, cập nhật `tests/history.test.jsx`.

**Cơ sở số liệu:**
- ESP32 gửi mỗi 5 s (`esp32/esp32.ino:43`).
- Backend gom bucket khi số dòng > 500, với `bucket = ceil(rangeMs/499)`: 1h = 7 215 ms, 24h = 173 147 ms, 7d = 1 212 025 ms.
- Hàng lỗi cảm biến có temp/hum là `null`. Lúc offline thì không có hàng nào.
- Công thức ngưỡng ngắt: `gapThresholdMs(range) = 3 × max(5000, bucket)`.

**Test viết trước:**
- `gapThresholdMs`: `realtime` 15000, `1h` 21645, `24h` 519441, `7d` 3636075.
- `rowsToSeries keeps null rows as null`: 3 hàng, hàng giữa `temperature:null` → `labels.length 3`, `temps[1] === null`, `hums[1] === null`. Hàng có timestamp hỏng vẫn bị bỏ.
- `buildChartOptions('light',{range:'7d'}).spanGaps === 3636075`.
- `threshold lines from rules`: `thresholds:{fan:45,critical:50}` → `plugins.thresholdLines.lines.map(l=>l.value)` toEqual `[45,50]`, label `'Quạt 45 °C'`, `'Nguy hiểm 50 °C'`. Không có thresholds → `[]`. `scales.y.suggestedMax >= 55`.
- `thresholdLinesPlugin draws dashed lines`:
  - Chart giả có `ctx` spy (save, restore, beginPath, moveTo, lineTo, stroke, setLineDash, fillText), `chartArea {top:0,bottom:200,left:0,right:300}`, `scales.y.getPixelForValue = v => 200 - v*2`.
  - `afterDatasetsDraw(chart,{}, {lines:[{value:45},{value:50}]})` → `setLineDash([6,4])`, `moveTo` 2 lần.
  - Giá trị có pixel nằm ngoài vùng vẽ thì bỏ qua.
- `HistoryPanel 24h draws null gap`: route history trả 3 hàng (giữa null) → `chartState.props.data.datasets[0].data[1] === null`, `chartState.props.options.spanGaps === 519441`.
- `chart thresholds come from /api/rules`: `chartState.props.options.plugins.thresholdLines.lines` có giá trị bằng rules trong mock.
- `options identity stable across readings`: phát 2 gói MQTT, `chartState.props.options` giữ cùng tham chiếu (zoom không bị reset).
- Sửa test cũ trong `history.test.jsx`:
  - `sensor-error packet does not add a chart point` đổi thành `sensor-error packet adds a null point`.
  - `row with null temperature is skipped` đổi thành `row with null temperature becomes a gap`.
  - `all rows invalid shows the empty message` giữ nguyên ý: mọi giá trị null cũng hiện thông báo rỗng.
- `csv keeps null rows as empty cells`.

**Cài đặt:**
- `rowsToSeries` đổi giá trị không hữu hạn thành `null`.
- `appendPoint` dùng `null` khi `reading.sensor_error`.
- `HistoryPanel` bỏ điều kiện return khi `sensor_error`.
- Kiểm tra rỗng: `labels.length === 0` hoặc mọi temp/hum đều `null`.
- `buildChartOptions(theme,{range,onZoomChange,thresholds})` thêm `spanGaps` ở cấp gốc (Chart.js 4.4.1: giá trị số vừa ngắt điểm null vừa ngắt khoảng cách lớn hơn số đó) và `plugins.thresholdLines`.
- Màu ngưỡng lấy từ token warn/critical trong `DESIGN.md`.
- Đăng ký plugin bằng `ChartJS.register`.
- `HistoryPanel` nhận prop `rules`; `useMemo` deps là `[theme, range, rules?.fan_temp_threshold, rules?.critical_temp_threshold]`.
- `seriesStats` đã bỏ qua null sẵn, giữ nguyên ô min/max/avg.

**Kiểm tra chuẩn. Commit:** `feat(react): đường ngưỡng trên biểu đồ, không nối qua chỗ mất dữ liệu`. PR base 26, tiêu đề `Bước 27: biểu đồ ngưỡng và khoảng trống thật (b4)`.

## Bước 9: b5, chi tiết hoàn thiện (executor)

`git checkout -b feat/react-28-polish`

**File:** `index.html`, `src/components/Footer.jsx`, `src/components/MetricCards.jsx`, `src/components/HistoryPanel.jsx`, `src/pages/DashboardPage.jsx`, `src/pages/LoginPage.jsx`; test `tests/polish.test.jsx`.

**Test viết trước:**
- `title`: `index.html` chứa `<title>Giám sát Tủ Rack Server</title>` và link icon (có từ bước 7).
- `footer`:
  - Text `Bài tập lớn Internet of Things · Trường ĐH Công Thương TP.HCM`.
  - Link `href="https://github.com/TienPMT/iot-rack-server-monitor"`, `target="_blank"`, `rel="noopener noreferrer"`.
  - Có cả ở dashboard và trang login.
- `metrics updated time`:
  - Trước gói đầu tiên, `#metricsUpdatedAt` = `'Đang chờ số đo đầu tiên...'`.
  - Sau gói MQTT, text = `'Cập nhật lúc ' + formatVnClock(reading.at)`. Dùng `vi.setSystemTime` để cố định giờ.
- `history loading spinner`: route history deferred → có `role="status"` và text `Đang tải lịch sử...`; resolve xong thì mất.
- Giữ nguyên text `-- °C` khi chưa có số. Test cũ đang dựa vào text này nên không thay bằng skeleton.

**Cài đặt:**
- State `loading` trong `selectRange`, reset trong mọi nhánh.
- Spinner dùng class Bootstrap `spinner-border spinner-border-sm`.

**Kiểm tra chuẩn. Commit:** `feat(react): tiêu đề, giờ cập nhật, trạng thái tải, footer`. PR base 27, tiêu đề `Bước 28: chi tiết hoàn thiện (b5)`.

## Bước 10: Gộp e2e #32 vào đỉnh chuỗi (executor)

Thư mục: worktree #32. `git status --short` phải sạch.
1. `git checkout -b test/react-29-e2e-sync feat/react-28-polish`
2. `git merge --no-ff test/react-20-e2e`
3. Xử lý xung đột:
   - **`frontend-react/package.json`:** hợp cả hai bên. Giữ script `test:e2e` và devDependency `@playwright/test: 1.65.1`, phiên bản pin đúng (`package.test.js` kiểm tra).
   - **`frontend-react/package-lock.json`:** chạy `git checkout --ours frontend-react/package-lock.json`, rồi `npm --prefix frontend-react install -D -E @playwright/test@1.65.1`, rồi `git add`.
   - **`.gitignore`, `HANDOFF.md`:** giữ dòng của cả hai bên.
   - **`frontend-react/README.md`** (từ #34): nếu `readme.test.js` kiểm tra bảng khớp `package.json` thì thêm dòng `@playwright/test 1.65.1 | Apache-2.0` (đọc license trong node_modules) để test xanh.
   - **`dist`:** #32 không sửa dist. Nếu vẫn bị xung đột thì xử lý như bước 4.
4. `npx --prefix frontend-react playwright install chromium` (nếu chưa cài). Sau đó chạy `npm --prefix frontend-react run test:e2e`.
5. `git commit --no-edit` để hoàn tất merge, kể cả khi e2e đỏ do UI mới.
6. Sửa spec trong một commit riêng, đúng các chỗ vỡ do UI mới. Ví dụ: hằng `TITLE`, chạy hai lần `fill`, `consoleGuard` (bỏ qua log đăng ký SW nếu có), cuộn ngang 375 px khi có footer và thẻ độ trễ.
7. Thêm e2e mới:
   - Đăng ký với mật khẩu nhập lại không khớp → không có request `/api/register`.
   - 429 có `Retry-After: 120` → hiện `2 phút`.
   - Thẻ độ trễ hiện `Chưa có lệnh nào trong 24 giờ`.
   - `sw.js` trả 200 và `/config.js` vẫn trả 200.
8. **Commit:** `test(e2e): cập nhật e2e theo giao diện mới`. PR base `feat/react-28-polish`, tiêu đề `Bước 29: gộp e2e #32 vào đỉnh chuỗi`. Body ghi: Trí chỉ cần merge nhánh này vào master.

## Bước 11: Kiểm tra toàn bộ trên nhánh đỉnh (runner)

Thư mục: worktree #32, nhánh `test/react-29-e2e-sync`.
```bash
npm run test:react
node --test "tests/frontend/*.test.js"
npm test                         # backend + frontend cũ; nếu cần Mongo thì ghi lại lỗi, không sửa
npm --prefix frontend-react run build && git diff --exit-code frontend-react/dist
npm --prefix frontend-react run test:e2e
```
Ghi số pass/fail của từng lệnh. Nếu có lỗi thì quay lại bước gây lỗi, sửa trên **nhánh đó**. Nhánh sau lấy bản sửa bằng `git merge <nhánh trước>`, không rebase.

## Bước 12: Cập nhật ghi chú gửi nhóm (executor soạn, kiểm lại sự thật theo code)

File `C:\Users\Yameow\Desktop\GuiNhom_Tuan.md` **đã có sẵn**: đọc trước, chỉ **bổ sung hoặc sửa từng mục**, giữ nguyên nội dung cũ còn đúng, không viết lại từ đầu. Mục 6 và 7 để **ở đây**, không commit vào repo, vì đây là tài liệu cá nhân và nội dung cho báo cáo. Đảm bảo có đủ các mục sau (có rồi thì cập nhật cho đúng):
1. **Danh sách PR:** #34 và 22-29, ghi số PR, nhánh, base, theo chuỗi. Lời dặn Trí: merge **một lần** nhánh `test/react-29-e2e-sync` vào master, không merge lần lượt.
2. **Kết quả test** của bước 11 (mục 2 yêu cầu gửi số pass/fail).
3. **Checklist mục 1:** 17 dòng gốc, có cột Đạt/Lỗi để trống. Thêm các dòng mới:
   - Nút "Đang xử lý..."
   - Ô nhập lại mật khẩu
   - 429 hiện số phút
   - Thẻ độ trễ
   - Bật thông báo và bíp
   - Cài PWA trên Chrome và điện thoại
   - Đường ngưỡng và khoảng trống 24-28/11
   - Footer

   Nhắc đặt lại cấu hình sau khi thử: Tự động, ngưỡng quạt 45, ngưỡng nguy hiểm 50, ngưỡng ẩm 85, bật đủ 4 luật.
4. **Danh sách ảnh mục 3**, kèm ghi chú: biểu đồ 7 ngày phải thấy khoảng trống.
5. **Bảng giấy phép** (trỏ tới `frontend-react/README.md` của #34), để Trí ghép vào README gốc nếu cần.
6. **Kịch bản clip mục 5:** 10 cảnh theo gợi ý, mỗi cảnh có thời lượng, người thao tác, câu thuyết minh. Đánh dấu 2 cảnh quay liền. Thêm cảnh 429 hiện số phút và thông báo trình duyệt.
7. **Khai báo AI (nháp 3 câu):** có dùng Claude để gợi ý code React, viết test Vitest/Playwright và rà soát. Mọi thay đổi đều qua test tự động và thử tay trên trình duyệt. Thành viên tự đọc lại và chịu trách nhiệm nội dung.
8. **Ôn vấn đáp mục 7**, dạng hỏi đáp ngắn:
   - `POST /api/login` trả JWT, lưu token và role vào localStorage.
   - `apiFetch` gắn Bearer; gặp 401 thì `clearSession` và `goToLogin`.
   - `RequireAuth` chỉ chặn ở giao diện; bảo vệ thật là `verifyToken` và `requireAdmin` ở backend.
   - MQTT over WSS cổng 8084 bằng tài khoản chỉ đọc: trình duyệt không publish được.
   - Điều khiển phải qua `POST /api/control` vì cần xác thực, kiểm tra chế độ (409), gắn `cmd_id`, đo độ trễ, và không lộ quyền publish.
   - Thêm các câu: Notification không phải push từ server; SW không cache `/api`, `config.js`, `index.html`; `spanGaps` và khoảng trống DHT22.

   Không ghi mật khẩu, địa chỉ broker hay tên người.

## Rủi ro cần để ý

- **Hash trong dist:** mỗi lần merge đều phải build lại. Sau mỗi commit chạy `git diff --exit-code frontend-react/dist`.
- **Đổi lỗi cảm biến sang mức `critical`** làm thay đổi màu banner. Test cũ trong `insights.test.js` và `iot-ui.test.jsx` phải sửa có chủ đích, không xoá.
- **Cache của SW:** nếu lỡ cache `index.html`, người dùng sẽ kẹt bản cũ. Test whitelist ở bước 7 là chốt chặn.
- **Notification, SW và cài PWA** chỉ chạy trên HTTPS hoặc localhost. Trên điện thoại phải để Tuấn thử.
- **Link repo ở footer** có thể đang private cho tới khi PR "chuẩn bị public" được merge.
