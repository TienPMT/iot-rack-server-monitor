# Frontend Dashboard (Tuấn) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. TDD per agent-skills:test-driven-development: every test step must be seen failing before the code step.

**Goal:** Replace the demo `Frontend/` with a real, authenticated, admin-aware dashboard (no fake data) and ship it as 5 reviewable PRs, then write Tuấn's report chapters.

**Architecture:** Plain browser scripts served by Express static: `config.js` → `window.RACK_CONFIG`, `api.js` → `window.RackApi`, `app.js` → `window.RackDashboard`, `login.js` → login page. Tests load the real HTML + scripts into jsdom with stubbed `fetch`, `mqtt`, `Chart`, and navigation.

**Tech Stack:** HTML, Bootstrap 5.3.0, Chart.js 4.4.1, MQTT.js 5.10.1 (CDN, pinned), Node 24 `node:test`, jsdom (devDependency).

**Spec:** `docs/superpowers/specs/2026-11-17-frontend-tuan-design.md`

## Global Constraints

- Never commit real secrets: `Frontend/config.js`, `.env`, `rack_web` password, admin passwords. `config.example.js` holds fake values only.
- No fake / random / hard-coded sensor data or device status anywhere in `Frontend/`.
- Tests never open real network connections (stub `fetch`, `mqtt.connect`).
- Do not touch production (`13-250-91-221.sslip.io`): no admin login, no `PUT /api/rules`, no `POST /api/control` there.
- No backend file changes except `package.json` (`devDependencies.jsdom`, `scripts.test`).
- Git: branch per PR from previous branch (or `origin/master` for PR1), small commits authored by Anh Tuan Pham, `git push -u`, `gh pr create` against `master`. **Never merge, never force-push.**
- Before every commit: `npm test` green (Mongo running locally for backend tests). Before every PR: manual checklist of that PR passed.
- Numbers shown with 1 decimal. Times via `toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })`.
- Model routing: implementation tasks → `executor` (Sonnet); command runs / grep checks → `runner` (Haiku); task + branch reviews → `planner` (Opus). No Fable.

## Review Focus

1. Expired / tampered token after page has loaded → any API call returns 401 → token cleared, redirect to `login.html` (Task 2 test `apiFetch 401 clears token and navigates`).
2. Garbage MQTT payload (non-JSON, string numbers, missing fields) → cards unchanged, no exception (Task 4 test `ignores invalid MQTT payloads`).
3. Backend down / network error on badge poll → grey "Chưa rõ trạng thái", no uncaught rejection (Task 4 test `badge shows unknown on fetch error`).
4. Normal user opens dashboard → no rule card, no control form in DOM visible; backend still returns 403 if forced (Tasks 8, 10 tests `hidden for role user`).
5. History range with zero points (fresh local DB) → chart empty + "Chưa có dữ liệu trong khoảng này" instead of stale realtime points (Task 9 test `empty history shows message`).

---

## Task 0: Local environment (no commit)

- [ ] `git checkout master && git pull`
- [ ] `docker run -d --name rack-mongo -p 27017:27017 mongo:7` (or `docker start rack-mongo`)
- [ ] `npm install`
- [ ] Create root `.env` exactly as in `iot_instruct.txt` (MONGO_URI `rack_dev`, MQTT `mqtt://broker.emqx.io:1883`, PORT 3000). Confirm `git status` does not list it.
- [ ] `ADMIN_USERNAME=admin_local ADMIN_PASSWORD=<local-only> npm run create-admin`; register one normal user via `login.html`.
- [ ] Baseline: `npm test` → record pass/fail count. If baseline already fails, stop and report to Tuấn (not our bug to hide).

---

## PR1 — `feat/fe-remove-mock` (due 18/11)

### Task 1: jsdom test harness

**Files:**
- Modify: `package.json` (`devDependencies.jsdom`, `scripts.test` → `node --test Backend/tests/ tests/frontend/`)
- Create: `tests/frontend/helpers/loadPage.js`
- Test: `tests/frontend/harness.test.js`

**Interfaces:**
- Produces: `loadPage({ page = 'index.html', scripts = [...], storage = {}, fetchRoutes = {}, config }) -> { window, document, fetchCalls, mqtt, navigations, flush(), close() }`
  - Reads `Frontend/<page>`, strips `<script src=http...>` tags, creates `new JSDOM(html, { url: 'http://localhost/<page>', runScripts: 'outside-only' })`.
  - Pre-seeds `localStorage` from `storage`; sets `window.RACK_CONFIG = config` (default fake config) unless `config === null`; sets `window.RACK_NAVIGATE = (url) => navigations.push(url)`.
  - `window.fetch` stub: key `"METHOD /path"` (query included) → `{ status, body }` or function `(init) => ({ status, body })`; unknown route → status 404; records `{ method, url, headers, body }` into `fetchCalls`.
  - `window.mqtt = { connect(url, opts) }` returning a fake client with `on(evt, cb)`, `subscribe(topic)`, `emit(evt, ...args)`, `end()`; `mqtt.calls` records connects.
  - `window.Chart` stub class storing `config`, `data`, `update()` counter.
  - Evals each local script in order (`Frontend/config.js` is never read; config comes from the option).
  - `flush()` awaits pending microtasks/fetch promises (`await new Promise(r => window.setTimeout(r, 0))` twice).
  - `close()` calls `window.close()` (stops intervals).

- [ ] **Step 1: Write failing test** `harness.test.js`: `loadPage({ scripts: [] })` returns a document whose `title` is `Rack Server Monitor`; `fetchCalls` empty; `close()` does not throw.
- [ ] **Step 2:** `node --test tests/frontend/` → FAIL (module not found).
- [ ] **Step 3:** `npm install --save-dev jsdom`; implement `loadPage`; update `scripts.test`.
- [ ] **Step 4:** `npm test` → all backend tests + harness PASS.
- [ ] **Step 5: Commit** `test(frontend): add jsdom harness for dashboard scripts`

### Task 2: `api.js` (token + apiFetch + login guard)

**Files:**
- Create: `Frontend/api.js`
- Test: `tests/frontend/api.test.js`

**Interfaces:**
- Produces on `window.RackApi`:
  - `getToken(): string|null`, `getRole(): 'admin'|'user'|null` (from `localStorage` keys `token`, `role` — same keys `login.html` already writes)
  - `clearSession(): void`
  - `navigate(url: string): void` → `window.RACK_NAVIGATE` if set, else `location.assign(url)`
  - `requireLogin(): boolean` → false + `navigate('login.html')` when no token
  - `apiFetch(path: string, { method = 'GET', body } = {}): Promise<{ status: number, ok: boolean, data: any }>` — adds `Authorization: Bearer <token>`, JSON body + header when `body` given; on 401 → `clearSession()` + `navigate('login.html')` and resolves `{ status: 401, ok: false, data }`; network error → resolves `{ status: 0, ok: false, data: null }` (never rejects).

- [ ] **Step 1: Failing tests:** `sends Bearer token`; `sends JSON body for PUT`; `apiFetch 401 clears token and navigates` (token/role removed, `navigations` = `['login.html']`); `network error resolves status 0`; `requireLogin without token navigates`; `requireLogin with token returns true`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(frontend): add apiFetch with bearer token and 401 redirect`

### Task 3: MQTT config out of source

**Files:**
- Create: `Frontend/config.example.js`, local-only `Frontend/config.js`
- Modify: `.gitignore` (add `Frontend/config.js`), `Frontend/index.html` (load `config.js`, `api.js`, `app.js` in that order; add `<small id="mqttStatus">`), `Frontend/app.js:23-31`
- Test: `tests/frontend/config.test.js`

**Interfaces:**
- Produces: `window.RACK_CONFIG = { mqttUrl: string, mqttUsername: string, mqttPassword: string, telemetryTopic: 'rack01/telemetry' }`
- `config.example.js` values: `mqttUrl: 'wss://broker.emqx.io:8084/mqtt'`, `mqttUsername: 'test'`, `mqttPassword: 'test'` with a comment "Copy to config.js; real rack_web password comes from Trí privately".

- [ ] **Step 1: Failing tests** (all with `storage: { token: 't', role: 'user' }`):
  - `connects with RACK_CONFIG values`: `mqtt.calls[0].url === config.mqttUrl`, `opts.username === config.mqttUsername`, `opts.password === config.mqttPassword`; subscribed topic `'rack01/telemetry'`.
  - `missing config shows error and does not connect`: `config: null` → `mqtt.calls.length === 0`, `#mqttStatus` text contains `Thiếu cấu hình MQTT`.
  - `app.js has no hard-coded credentials`: source of `Frontend/app.js` does not match `/emqxsl\.com|password:\s*'/`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** implement; `git check-ignore Frontend/config.js` prints the path.
- [ ] **Step 4:** `npm test` PASS.
- [ ] **Step 5: Commit** `feat(frontend): read MQTT settings from git-ignored config.js`

### Task 4: Dashboard cleanup, realtime cards, device badge

**Files:**
- Modify: `Frontend/app.js` (rewrite), `Frontend/index.html` (badge `<span id="deviceBadge" class="badge bg-secondary">Đang tải...</span>`, `<small id="mqttStatus">`; remove "Mock data"), `Frontend/style.css`
- Test: `tests/frontend/dashboard.test.js`

**Interfaces:**
- Consumes: `RackApi.requireLogin`, `RackApi.apiFetch`, `RACK_CONFIG`
- Produces on `window.RackDashboard`:
  - `formatOneDecimal(n: number): string` (`48.79999924 → '48.8'`)
  - `formatVnTime(date: Date|string): string`
  - `parseTelemetry(text: string): {temperature, humidity, water_leak}|null` (null if not JSON, or temperature/humidity not finite numbers, or water_leak not boolean)
  - `applyTelemetry(reading): void` (updates `#currentTemp`, `#currentHum`, `#currentWater`, pushes to chart when in realtime mode, keeps last 20 points)
  - `refreshDeviceStatus(): Promise<void>`; polling `DEVICE_POLL_MS = 15000`
  - `state = { mode: 'realtime', rules: null, role }`
- `init()` runs at end of `app.js`: `if (!RackApi.requireLogin()) return;` then chart, MQTT, badge.
- Badge text map: `online` → `Thiết bị trực tuyến` (`bg-success`), `offline` → `Thiết bị mất kết nối` (`bg-danger`), anything else / error → `Chưa rõ trạng thái` (`bg-secondary`).

- [ ] **Step 1: Failing tests:**
  - `no fake data leftovers`: `app.js` + `index.html` sources do not match `/generateFakeData|toggleDevice|Mock data|Math\.random\(\)\s*\*/`.
  - `no token redirects to login and does not connect MQTT`.
  - `telemetry message updates cards with one decimal`: emit `('message','rack01/telemetry', Buffer/str '{"temperature":30.04,"humidity":48.79999924,"water_leak":false}')` → `30.0 °C`, `48.8 %`, `An toàn`.
  - `water leak true shows warning`: text `CẢNH BÁO RÒ NƯỚC`, class `alert-text`.
  - `ignores invalid MQTT payloads`: `'not json'`, `'{"temperature":"30","humidity":50,"water_leak":false}'` → cards stay `--`, no throw.
  - `chart keeps last 20 realtime points`: 25 messages → `labels.length === 20`.
  - `badge online/offline/unknown`: route `GET /api/device/status` → each status → text + class above.
  - `badge shows unknown on fetch error`: route returns status 500 → `Chưa rõ trạng thái`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `npm test` PASS.
- [ ] **Step 5: Commit** (can be 2 commits: `fix(frontend): remove leftover fake data calls`, `feat(frontend): device status badge from /api/device/status`)

### Task 5: Pin CDN, manual check, open PR1

**Files:** Modify `Frontend/index.html`, `Frontend/login.html` (CDN URLs).

- [ ] **Step 1: Failing test** `cdn versions pinned`: every `https://` script/link in both HTML files matches `@\d+\.\d+\.\d+/`.
- [ ] **Step 2–4:** set `bootstrap@5.3.0`, `chart.js@4.4.1/dist/chart.umd.min.js`, `mqtt@5.10.1/dist/mqtt.min.js`; test PASS; open each URL once (curl -I → 200).
- [ ] **Step 5: Manual checklist (Chrome, local backend `npm start`):** login → dashboard; badge `Chưa rõ trạng thái` on empty local DB (truthful); publish `{"temperature":30,"humidity":60,"water_leak":false}` to `rack01/telemetry` on broker.emqx.io → cards change without F5; console has no errors; logout by clearing storage → redirected to login.
- [ ] **Step 6:** `git diff origin/master --stat`; `git grep` the diff for the real `rack_web` password, the old broker account and the EMQX host (patterns kept locally, never written in the repo) → no output.
- [ ] **Step 7: Commit, push, PR** `gh pr create --base master --title "feat(frontend): remove mock data, device badge, config.js" --body` including: test results, manual checklist, **note for Trí: create `Frontend/config.js` on the server from `config.example.js` before deploy, otherwise realtime shows "Thiếu cấu hình MQTT"; also the old broker account hard-coded in earlier app.js is in git history and the public app.js — suggest rotating.** Do not merge.

---

## PR2 — `feat/fe-auth-guard` (due 20/11, branch from `feat/fe-remove-mock`)

### Task 6: Login page script + logout + 429

**Files:**
- Create: `Frontend/login.js` (move inline script out of `login.html`)
- Modify: `Frontend/login.html`, `Frontend/index.html` (logout button `#logoutBtn`, username/role label `#userRole`), `Frontend/app.js`
- Test: `tests/frontend/login.test.js`, add to `dashboard.test.js`

**Interfaces:** `login.js` uses `RackApi.navigate`; stores `token`, `role` in `localStorage`.

- [ ] **Step 1: Failing tests:**
  - `login success stores token and role and goes to index.html`.
  - `login 401 shows backend message`.
  - `login 429 shows rate-limit message`: text `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.`
  - `login network error shows Không thể kết nối đến máy chủ`.
  - `already logged in visiting login.html goes to index.html`.
  - `logout clears session and navigates to login.html`.
  - `role label shows Quản trị viên / Người dùng`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual: wrong password 6× on **local** backend → 429 message visible. Screenshot for report.
- [ ] **Step 6: Commit, push, PR** (body says "depends on #<PR1>"). Do not merge.

---

## PR3 — `feat/fe-rules-card` (due 20/11, branch from PR2)

### Task 7: Thresholds from `GET /api/rules`

**Files:** Modify `Frontend/app.js`; Test `tests/frontend/rules.test.js`

**Interfaces:**
- Produces: `RackDashboard.loadRules(): Promise<void>` (sets `state.rules`); `tempLevel(t, rules): 'normal'|'warn'|'critical'`; `humidityLevel(h, rules): 'normal'|'critical'`. Classes: `text-warning` (warn), `text-danger` (critical).
- Rules missing (request failed) → level always `normal` (no invented threshold).

- [ ] **Step 1: Failing tests:** `tempLevel` table — rules `{fan 45, critical 50}`: 44.9→normal, 45→warn, 49.9→warn, 50→critical; `humidityLevel` 84.9→normal, 85→critical; `no rules means normal`; `card colour follows rules after telemetry`; `app.js has no hard-coded 33`.
- [ ] **Step 2–5:** FAIL → implement → PASS → commit `feat(frontend): colour readings by thresholds from /api/rules`.

### Task 8: Admin rule card

**Files:** Modify `Frontend/index.html` (card `#rulesCard` with inputs `fan_temp_threshold`, `critical_temp_threshold`, `humidity_alert_threshold`, switches `fan_rule_enabled`, `leak_alarm_enabled`, `humidity_alarm_enabled`, `critical_power_enabled`, select `mode`), `Frontend/app.js`; Test `rules.test.js`

**Interfaces:** `RackDashboard.collectRuleForm(): object` (numbers as `Number`, booleans), `validateRuleForm(v): string[]` (0–100, fan < critical), `saveRules(): Promise<void>` → `PUT /api/rules`.

- [ ] **Step 1: Failing tests:** `hidden for role user` (`#rulesCard` has `d-none`); `admin sees form filled from GET /api/rules`; `save sends PUT with numbers and booleans`; `client blocks fan >= critical without request`; `400 shows server errors list`; `403 shows Cần quyền Admin`; `success shows Đã lưu cấu hình and updates state.rules`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual on **local** backend as `admin_local`: change fan threshold, reload, value persisted. **Never on production.**
- [ ] **Step 6: Commit, push, PR** (depends on PR2).

---

## PR4 — `feat/fe-history-control` (due 21/11, branch from PR3)

### Task 9: History ranges

**Files:** Modify `Frontend/index.html` (buttons `data-range="realtime|1h|24h|7d"`, `#historyMsg`), `Frontend/app.js`; Test `tests/frontend/history.test.js`

**Interfaces:** `RackDashboard.selectRange(range): Promise<void>`; `state.mode` becomes the range.

- [ ] **Step 1: Failing tests:** `click 1h fetches /api/history?range=1h`; `labels use Vietnam time` (timestamp `2026-11-17T00:00:00Z` → label contains `07:00`); `history mode ignores live points for chart but updates cards`; `back to realtime clears chart`; `empty history shows message` (`Chưa có dữ liệu trong khoảng này`); `400/500 shows Không tải được lịch sử`; active button gets class `active`.
- [ ] **Step 2–5:** FAIL → implement → PASS → commit.

### Task 10: Control form (option B) + mode badge

**Files:** Modify `Frontend/index.html` (`#controlCard`: selects `#fanCmd`, `#alarmCmd` ON/OFF, button `#sendCmd`, `#lastCmd`, `#modeBadge`), `Frontend/app.js`; Test `tests/frontend/control.test.js`

**Interfaces:** `RackDashboard.sendControl(): Promise<void>` → `POST /api/control` body `{ fan, alarm }` (always both).

- [ ] **Step 1: Failing tests:** `hidden for role user`; `sends both fan and alarm`; `200 shows Lệnh gần nhất: quạt ON, còi OFF (cmd_id …)` from response `commands`/`cmd_id`; `409 shows auto-mode message`; `503 shows MQTT message`; `button disabled while sending`; `mode badge shows Tự động / Thủ công from rules.mode`; `no relay state text like Đang bật before any response`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual on local backend (`mode=auto`) → 409 message. Local `mode=manual` → 200 and command visible in MQTT Explorer on `rack01/control` (public test broker). Production: **do not press** before 23/11.
- [ ] **Step 6: Commit, push, PR** (depends on PR3).

---

## PR5 — `feat/fe-responsive` (due 22/11, branch from PR4)

### Task 11: Responsive pass

**Files:** Modify `Frontend/style.css`, `Frontend/index.html` (classes only)

- [ ] **Step 1:** Chrome DevTools at 375×667 (iPhone SE), 390×844, 768×1024, 1366×768: no horizontal scroll, cards stack, chart height ≤ 60vh on phone, buttons wrap.
- [ ] **Step 2:** Add test `index has viewport meta and no fixed 400px chart height` (style moved to CSS class).
- [ ] **Step 3:** Fix CSS; `npm test` PASS.
- [ ] **Step 4:** Screenshots (local backend, no secrets/host visible) saved to `docs/bao-cao/Image/` (git-ignored); crop for report.
- [ ] **Step 5: Commit, push, PR** (depends on PR4).

---

## Task 12: Word report (no PR — send file to Trí, due 23/11)

**File:** `docs/bao-cao/phan-viec/IoT_BaoCao_Tuan.docx` only. Keep heading names/styles; replace yellow notes.

- [ ] Ch2 "WebSocket" (~1 page): WebSocket handshake/full-duplex; browser cannot open raw TCP so MQTT runs over WSS port 8084 path `/mqtt`; MQTT.js 5.10.1; limits (credentials visible in browser → read-only `rack_web` account + ACL subscribe-only; dashboard depends on broker uptime).
- [ ] Ch3 "Thiết kế giao diện" (~1.5 pages): screens (login, dashboard, admin card, control), flow, screenshots with captions `Hình 3.x`, table screen ↔ API (Bảng 3.4 references).
- [ ] Ch4 "Frontend" (~1.5 pages): 3–4 key snippets ≤ 70 chars/line (`apiFetch`, `parseTelemetry`, `selectRange`, `sendControl`) with short explanation.
- [ ] Any unmeasured number → `[điền sau: ...]` yellow. Tuấn reviews wording before sending.

---

## Test Case Matrix

| ID | Area | Case | Expected | Type | Task |
|---|---|---|---|---|---|
| FE-01 | Mock | Source has no fake data helpers / "Mock data" | grep clean | auto | 4 |
| FE-02 | Config | config missing | "Thiếu cấu hình MQTT", no connect | auto | 3 |
| FE-03 | Config | app.js has no credentials | grep clean | auto | 3 |
| FE-04 | Auth | No token on dashboard | redirect login, no MQTT | auto | 2,4 |
| FE-05 | Auth | API 401 mid-session | session cleared, redirect | auto | 2 |
| FE-06 | Auth | Login 429 | rate-limit message | auto + manual | 6 |
| FE-07 | Auth | Logout | storage cleared, redirect | auto | 6 |
| FE-08 | Realtime | Valid telemetry | cards update, 1 decimal, no F5 | auto + manual | 4 |
| FE-09 | Realtime | Invalid payload | ignored, no throw | auto | 4 |
| FE-10 | Realtime | 25 messages | chart keeps 20 | auto | 4 |
| FE-11 | Badge | online/offline/unknown/500 | correct text/colour | auto | 4 |
| FE-12 | Rules | Threshold boundaries 45/50/85 | normal/warn/critical | auto | 7 |
| FE-13 | Rules | User role | rule card hidden | auto | 8 |
| FE-14 | Rules | fan ≥ critical | blocked client-side | auto | 8 |
| FE-15 | Rules | PUT 400/403/200 | message per status | auto | 8 |
| FE-16 | History | 1h/24h/7d | correct query, VN time | auto | 9 |
| FE-17 | History | Empty / error | message, no stale points | auto | 9 |
| FE-18 | Control | Always both fields | body `{fan, alarm}` | auto | 10 |
| FE-19 | Control | 409 / 503 / 200 | message per status, no fake state | auto + manual | 10 |
| FE-20 | CDN | Versions pinned | `@x.y.z` everywhere | auto | 5 |
| FE-21 | Responsive | 375 / 768 / 1366 widths | no horizontal scroll | manual | 11 |
| FE-22 | Secrets | Diff before PR | no real passwords/hosts | manual (grep) | 5–11 |
