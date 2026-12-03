# Kế hoạch: Tab Điều khiển (mục 4) và sửa thông báo/tiếng bíp (mục 5)

Nguồn: GiaoViec_Tuan mục 4 và 5. Người dùng đã duyệt plan ngày 2026-12-04.

**Quyết định đã chốt**
- Tab Điều khiển có AlertBanner ngay dưới dải số đo.
- `MonitorProvider` chỉ bọc 2 route Tổng quan và Điều khiển. Ba tab admin còn lại (Lịch sử lệnh, Người dùng, Nhật ký thao tác) vẫn không mở MQTT.
- Sau khi test và build đạt: push, mở PR vào master, không merge.
- Không sửa `public/sw.js`, không sửa backend, không thêm thư viện.
- Mở khoá âm thanh nghe 4 sự kiện: `pointerdown`, `pointerup`, `touchend`, `keydown`.

**Quy tắc chung**
- Mỗi bước TDD là 1 commit: viết test, chạy cho đỏ đúng lý do, sửa code, chạy cho xanh.
- Commit theo conventional commit, viết tiếng Anh.
- `git add` đúng file của bước. Không dùng `git add -A` ở gốc repo vì `.claude/` chưa track.
- Không rebase, không force, không `reset --hard`.
- Mọi lệnh chạy trong `frontend-react`:
  - Toàn bộ test: `npx vitest run`.
  - Một file: `npx vitest run tests/<file>`.
- Node 24 chạy được. Nếu Node từ 25 trở lên thì đặt `NODE_OPTIONS=--no-experimental-webstorage`.
- Baseline: 448/448 test đạt.
- `dist/` chỉ build và commit ở bước cuối của mỗi phần.

---

## PHẦN A: Tab Điều khiển (nhánh `feat/control-tab`, cắt từ master 4de6ab5)

### Thiết kế

**`src/lib/navigation.js`**
- Thêm `ROUTES.control = '/control'`.
- Thêm mục `{ path: ROUTES.control, label: 'Điều khiển', icon: 'bi-toggles', adminOnly: true }` vào `NAV_ITEMS`, ngay sau Tổng quan.

**`src/components/MonitorProvider.jsx` (mới)**
- Export default `MonitorProvider({ children })` và export `useMonitor()`.
- Chuyển nguyên logic dữ liệu hiện có trong `DashboardPage.jsx` sang đây:
  - các hook `useDeviceStatus`, `useRules`, `useTelemetry` (chỉ 1 kết nối), `useCriticalNotifier(alerts)`;
  - các state `lastReading`, `staleFlag`, `sessionEvents` và hàm `postEvents`;
  - xử lý `alertOnsets` trong `onReading`, giá trị `alerts` và `lastSeenAt`.
- Context trả về `{ status, rules, loaded, loadFailed, setRules, reload, lastReading, staleFlag, sessionEvents, postEvents, statusText, alerts, lastSeenAt }`.
- Gọi `useMonitor()` ngoài provider thì ném `Error('useMonitor must be used inside MonitorProvider')`.

**`src/App.jsx`**
- Trong route `RequireAuth`/`AppLayout`, thêm nhóm route:
  ```jsx
  <Route element={<MonitorProvider><Outlet /></MonitorProvider>}>
    <Route path={ROUTES.overview} element={<DashboardPage />} />
    <Route path={ROUTES.control} element={<RequireAdmin><ControlPage /></RequireAdmin>} />
  </Route>
  ```
- Các route `commands`, `users`, `audit` giữ nguyên, nằm ngoài nhóm này.

**`src/lib/telemetry.js`**
- Thêm hàm thuần `readingView(reading, rules)`.
- Hàm trả `{ tempText, tempCls, tLevel, humText, humCls, hLevel, waterText, waterCls, wLevel }`, logic chép từ `MetricCards.jsx`.
- `MetricCards` chuyển sang dùng `readingView`, markup giữ nguyên.

**`src/components/LiveStrip.jsx` (mới)**
- Props: `{ reading, rules, badge, modeInfo }`.
- Bọc trong `<section id="liveSection">`, gồm:
  - `<p id="liveUpdatedAt" className="metrics-updated small text-muted mb-2">`;
  - `<div id="liveStrip" className="row g-2 mb-3">` chứa 5 ô.
- Mỗi ô dùng class `col-6 col-md-4 col-xl` và markup `.stat-tile`, `.stat-icon`, `.stat-body`, `.stat-value`, `.stat-sub` như `StatusStrip`. Không thêm CSS.
- Id giá trị của 5 ô:
  - `liveTemp`: nhiệt độ.
  - `liveHum`: độ ẩm.
  - `liveWater`: rò nước.
  - `liveDevice`: trạng thái thiết bị, class lấy từ `badge.cls`, chấm màu theo `badgeDotClass`.
  - `liveMode`: chế độ, class lấy từ `modeInfo.cls`, chấm màu theo `badgeDotClass`.

**`src/pages/ControlPage.jsx` (mới)**
- `<main id="controlPage" className="container-xl pt-3">`, từ trên xuống:
  - `LiveStrip`;
  - `AlertBanner`;
  - `<div id="controlPanels" className="row g-3">`:
    - `RulesCard` trong `col-12 col-xl-7`, `onSaved={setRules}`;
    - `ControlCard` trong `col-12 col-xl-5`, `onConflict={reload}`, `onConfirmed={(ev) => postEvents([ev])}`;
  - `<div id="controlStats" className="row g-3">`: `LastCommandCard` và `LatencyCard`, mỗi thẻ trong `col-12 col-xl-6`.

**`DashboardPage.jsx` (sau khi sửa)**
- Lấy toàn bộ dữ liệu từ `useMonitor()`.
- Còn lại:
  - `StatusStrip`, `AlertBanner`, `MetricCards`, `staleNote`, `HistoryPanel`;
  - cột phải: `EventBoard` rồi `LastCommandCard`.
- Bỏ `#adminPanels`, `LatencyCard`, `getRole`, `isAdmin`.

### Test cũ phải sửa
- **`nav.test.jsx` (bước A4):**
  - Destructure thành `[OVERVIEW, CONTROL, COMMANDS, USERS, AUDIT]`.
  - Đổi tên test thành "five tabs".
  - Thêm `'#/control'` vào test redirect của user.
- **`control.test.jsx` (bước A5):**
  - `setup` dùng `hash: '#/control'`.
  - Test của user chờ hash trở về `'#/'`.
- **`rules.test.jsx` (bước A5):**
  - `setup` nhận thêm `hash`.
  - `adminReady` và test load failure dùng `#/control`.
  - Test success đổi `modeBadge` thành `liveMode`, `currentTemp` thành `liveTemp`.
- **`iot-ui.test.jsx`:**
  - Bước A5: `setup` nhận thêm `hash`. Test lệnh tay mở `#/control`, gửi lệnh, bấm tab Tổng quan rồi kiểm `eventBoard`.
  - Bước A6: test "admin layout" viết lại thành "admin overview has no rules, control or latency panels".
- **`status-strip.test.jsx` (bước A6):**
  - Cột phải chỉ còn `['eventBoard','lastCommandCard']`.
  - `adminPanels` phải là null.
- **`ui-refresh.test.jsx` (bước A6):**
  - Danh sách panel của Tổng quan thành `tempBoard`, `humBoard`, `leakBoard`, `eventBoard`, `historyPanel`, `lastCommandCard`.
  - Thêm test panel-head cho `#/control`.
- **`latency.test.jsx` (bước A6):**
  - Không vai trò nào thấy `latencyCard` ở Tổng quan.
  - Admin thấy `latencyCard` ở `#/control`, nằm trong `#controlStats`.
- **`e2e/dashboard.spec.js` (bước A7):** chuyển các assert về rules, control, latency sang tab Điều khiển, kiểm thêm màn 375 px ở tab Điều khiển.
- **Phải vẫn đạt:** test "does not open MQTT on an admin page".

### Các bước
- **A0:** kiểm baseline 448/448, commit file plan.
  - Commit: `docs(plan): control tab and notification fixes`
- **A1:** `readingView` cùng test `tests/reading-view.test.js`.
  - Test: chưa có reading; nhiệt warn/critical; độ ẩm critical; rò nước; lỗi cảm biến.
  - Commit: `refactor(react): share reading display logic via readingView`
- **A2:** `LiveStrip` cùng test `tests/live-strip.test.jsx`.
  - Test: hiện chỗ trống khi chưa có số; hiện giá trị và màu theo ngưỡng; rò nước; ô thiết bị và chế độ; có 5 ô với `col-6`.
  - Commit: `feat(react): compact live readings strip`
- **A3:** `MonitorProvider`, lúc này chỉ bọc route overview, cùng test `tests/monitor-provider.test.jsx`.
  - Test: chỉ 1 kết nối MQTT; alerts lấy từ reading; `postEvents` thêm sự kiện; gọi `useMonitor` ngoài provider thì ném lỗi.
  - Commit: `refactor(react): move dashboard data hooks into MonitorProvider`
- **A4:** `ControlPage`, route `/control`, tab mới; test `tests/control-tab.test.jsx` và sửa `nav.test.jsx`. Test mới:
  - admin thấy tab ở vị trí thứ 2;
  - user không thấy tab;
  - user gõ `#/control` bị đưa về Tổng quan, vẫn 1 kết nối MQTT;
  - bố cục: liveSection đứng đầu, sau đó controlPanels (rules `col-xl-7`, control `col-xl-5`), rồi controlStats;
  - số đo realtime cập nhật;
  - banner nằm ngay dưới liveSection;
  - chuyển qua lại giữa 2 tab vẫn 1 kết nối, `end` không bị gọi;
  - lệnh tay `cmd_id c42` hiện trong Bảng sự kiện ở Tổng quan;
  - 3 tab admin còn lại không mở MQTT.
  - Commit: `feat(react): admin-only control tab sharing one MQTT connection`
- **A5:** chuyển test cũ sang `#/control`.
  - Commit: `test(react): run rules and control tests on the control tab`
- **A6:** gọn trang Tổng quan và sửa test bố cục. Viết test trước cho đỏ, rồi mới sửa `src`.
  - Commit: `feat(react): overview is monitoring only, admin panels live on the control tab`
- **A7:** sửa e2e. Nếu thiếu trình duyệt Playwright thì không cài, ghi vào PR.
  - Commit: `test(e2e): cover the control tab and the slimmer overview`
- **A8:**
  1. Chạy vitest, `npm run build`, chạy lại vitest.
  2. Trong `frontend-react`: `git add -A dist` rồi commit `build(react): rebuild dist for the control tab`.
  3. Build lại lần nữa, `git diff --exit-code dist` phải không có thay đổi.
  4. `git push -u origin feat/control-tab`.
  5. `gh pr create --base master`, thân PR tiếng Việt. Ghi rõ PR nào merge sau thì phải merge master vào và build lại `dist`.

---

## PHẦN B: Thông báo và tiếng bíp (nhánh `fix/mobile-notification`, cắt từ master)

### Thiết kế

**`src/lib/notify.js`**
- Thêm hằng `WARN_TITLE = 'Cảnh báo - Tủ Rack Server'` và `WARN_TAG = 'rack-warning'`.
- Thêm `newWarnings(prevKeys, alerts)`:
  - trả các alert mức warn có key không nằm trong `prevKeys`;
  - `prevKeys` là key của mọi mức ở lần trước, nên nhiệt hạ từ critical về warn thì không báo lại.
- Đổi thành `showNotification(alerts, { title = NOTIFY_TITLE, tag = NOTIFY_TAG } = {})`, trả `Promise<boolean>`:
  - Không hỗ trợ Notification hoặc `permission !== 'granted'`: trả `false`, không gọi gì.
  - Có `navigator.serviceWorker.getRegistration`:
    - có `reg.showNotification` thì gọi `reg.showNotification(title, options)`;
    - không có thì gọi `construct()`;
    - lỗi thì `console.warn('[notify] ...', err)`.
  - Không có service worker API: gọi `construct()` đồng bộ để các test cũ vẫn đúng.
  - `construct()` chạy `new window.Notification(...)` trong `try`. Lỗi thì `console.warn`, không còn catch rỗng.
- `unlockAudio()` trả `Promise<boolean>`:
  - `true` khi không có Web Audio hoặc `ctx.state` đã là `running`;
  - còn lại gọi `ctx.resume()` đồng bộ, rồi trả `ctx.state === 'running'`;
  - `resume` lỗi thì `console.warn` và trả `false`.

**`src/hooks/useCriticalNotifier.js`**
- Giữ nguyên tên và chữ ký.
- Theo dõi riêng key critical và key của mọi mức.
- Critical mới: `showNotification` với tiêu đề cũ, kèm `beep()`.
- Warn mới: `showNotification(fresh, { title: WARN_TITLE, tag: WARN_TAG })`, không bíp.
- `beep()` không phụ thuộc quyền thông báo.

**`src/hooks/useAudioUnlock.js` (mới)**
- `UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown']`.
- Mỗi event gắn bằng `addEventListener` với `{ capture: true }`.
- Gỡ listener chỉ khi `unlockAudio()` trả `true`. Gỡ thêm khi unmount.

**`src/App.jsx`**
- Gọi `useAudioUnlock()` ở đầu `App()`.

### Các bước
- **B0:** `git switch master`, `git pull --ff-only`, `git switch -c fix/mobile-notification`, chạy baseline.
- **B1:** `showNotification` dùng service worker, có fallback và `console.warn`.
  - Test trong `notify.test.jsx`:
    - có registration thì gọi `reg.showNotification`, không gọi `new Notification`;
    - không có registration thì dùng `new Notification`;
    - không có service worker API thì gọi đồng bộ;
    - chưa cấp quyền thì không gọi gì;
    - constructor lỗi thì có `console.warn`;
    - registration reject thì có `console.warn`.
  - Commit: `fix(react): show notifications through the service worker on mobile`
- **B2:** thông báo mức warn.
  - Test:
    - `newWarnings`;
    - warn mới có thông báo với tiêu đề warn, không bíp (viết lại test cũ "warning-only readings never notify");
    - warn giữ nguyên qua nhiều gói tin không báo lại;
    - warn lên critical bíp 1 lần, hạ về warn không báo lại;
    - critical bíp cả khi chưa cấp quyền thông báo.
  - Commit: `feat(react): notify fan and humidity warnings without a beep`
- **B3:** `unlockAudio` trả kết quả và hook `useAudioUnlock`, test `tests/audio-unlock.test.jsx`.
  - Test:
    - lần `pointerdown` đầu thì `resume` và gỡ listener;
    - `pointerup`, `touchend`, `keydown` cũng mở khoá;
    - context vẫn suspended thì tiếp tục nghe;
    - không có Web Audio thì gỡ listener, không throw;
    - unmount thì gỡ listener;
    - `resume` reject thì trả `false` và `console.warn`.
  - Commit: `fix(react): unlock audio on the first tap or key press`
- **B4:** gắn `useAudioUnlock` vào `App`.
  - Test:
    - chạm lần đầu ở trang login mở khoá âm thanh;
    - quyền đã là `granted` lúc tải trang thì lần chạm đầu vẫn mở khoá.
  - Commit: `fix(react): unlock audio app-wide, including the login page`
- **B5:** giống A8.
  - Commit `build(react): rebuild dist for notification fixes`.
  - `git push -u origin fix/mobile-notification`, mở PR vào master.
  - Thân PR ghi:
    - giới hạn: thông báo chỉ hiện khi trang đang mở, Web Push là hướng phát triển;
    - danh sách thử tay;
    - xung đột `dist` với PR tab Điều khiển.

## Rủi ro
- Hai PR đều sửa `App.jsx` (khác đoạn) và `dist/` (chắc chắn xung đột). PR merge sau phải merge master vào, rồi build lại.
- jsdom không đo được bố cục. Màn 375 px kiểm bằng e2e và ảnh chụp tay.
- `HistoryPanel` remount khi chuyển tab, nên bộ đệm realtime của biểu đồ bắt đầu lại. Chấp nhận được.
