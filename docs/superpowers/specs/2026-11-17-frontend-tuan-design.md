# Frontend dashboard (Tuấn) — design

Date: 2026-11-17. Owner: Phạm Anh Tuấn. Source of requirements: `Tasks.md` section "Tuấn", `iot_instruct.txt` (group chat instructions).

## Intent

Turn `Frontend/` from a demo page into the real admin dashboard required by the course rubric, before the video shoot (23–24/11). Hard rule from the rubric: any hard-coded / fake data visible in the clip = 0 points for the whole group. Every change must be reviewable by Trí as a small PR.

## Goals

1. **T4 (due 18/11):** remove fake-data leftovers (`setInterval(generateFakeData)`, `toggleDevice`, "Mock data" text). Online/offline badge from `GET /api/device/status`. Pin CDN versions. MQTT settings moved to `Frontend/config.js` (git-ignored) + `Frontend/config.example.js` with fake values.
2. **U4 (20/11):** `Frontend/api.js` with `apiFetch` (Bearer token, 401 → back to `login.html`), page guard when not logged in, logout button, readable 429 message on login.
3. **U6 (20/11):** rule config card visible to admin only (3 thresholds, 4 switches, auto/manual), saved via `PUT /api/rules`. Red-highlight thresholds come from `GET /api/rules` (not the hard-coded 33 °C).
4. **T1/T3 (21/11):** Realtime / 1h / 24h / 7d buttons calling `/api/history?range=`, labels in Vietnam time. Fan / alarm buttons calling `POST /api/control`, auto/manual mode shown. 409 (auto mode) shown as a clear message.
5. **Responsive (22/11):** check phone layouts, take screenshots.
6. **Word (23/11):** Ch2 WebSocket / MQTT over WSS, Ch3 UI design, Ch4 frontend, written into `docs/bao-cao/phan-viec/IoT_BaoCao_Tuan.docx`, sent to Trí (not merged by us).

## Non-goals

- No React/Tailwind migration (optional in Tasks.md; not worth the risk before the deadline).
- No backend changes. If a backend gap is found, report it to Trí.
- No changes to the real system: no login with admin on production, no mode switch, no control commands, no rule edits on `13-250-91-221.sslip.io`.

## Anti-goals (failure even if it "works")

- Any fake / random / hard-coded sensor value or status reachable in the UI.
- A real password (MQTT `rack_web`, admin, Atlas) committed to git or written into a PR.
- Tests that open real network connections (EMQX, production API).
- Merging or force-pushing. Every unit of work ends as an open PR for Trí.

## Constraints

- Plain HTML + Bootstrap 5 + Chart.js + MQTT.js from CDN, served by Express static from `Frontend/` on the same origin as `/api`.
- Backend contracts (from `Backend/routes/api.js`):
  - `POST /api/login` → `{ token, role }`; 429 after 5 failed attempts in 15 min.
  - `GET /api/device/status` (token) → `{ status: online|offline|unknown, since, events[] }`.
  - `GET /api/history?range=1h|24h|7d` (token) → `[{ temperature, humidity, water_leak, timestamp }]`, 400 on bad range.
  - `GET /api/rules` (token), `PUT /api/rules` (admin; 400 on invalid, unknown fields rejected, fan < critical).
  - `POST /api/control` (admin) body `{ fan?, alarm? }` with `"ON"|"OFF"`; 409 in auto mode, 503 if MQTT down, 400 if first command lacks both fields.
- Local dev only: MongoDB in Docker (`mongo:7`), `.env` per `iot_instruct.txt`, public test broker `broker.emqx.io`.
- `config.js` is served publicly by Express, so whatever is in it (the read-only `rack_web` account) is visible to any visitor. Accepted by the group because that account is subscribe-only. Production `config.js` must be created on the server by Trí (noted in PR).

## Approaches considered (testing)

| Option | Trade-off | Decision |
|---|---|---|
| A. Pure logic in node:test + manual browser checklist | No new dependency, but DOM behaviour untested | Rejected |
| **B. jsdom devDependency, load the real Frontend scripts into a fake window with stubbed `fetch`, `mqtt`, `Chart`** | Tests DOM + logic; adds one devDependency and edits `package.json` (Trí's file, mention in PR). Server unaffected: deploy uses `npm install --omit=dev` | **Chosen by Tuấn** |
| C. Playwright E2E | Strongest but heavy install, slow, overkill for the deadline | Rejected |

## Design decisions

- **Script layout:** `config.js` (sets `window.RACK_CONFIG`), `api.js` (`window.RackApi`: token storage, `apiFetch`, `requireLogin`, `logout`), `app.js` (dashboard). Plain browser globals, no bundler. Tests load files with jsdom `window.eval(source)`.
- **api.js moves into the first PR** (earlier than Tasks.md's 20/11) because the 18/11 badge needs an authenticated call to `/api/device/status`. *(Tuấn's call — confirm.)*
- **Badge:** poll `/api/device/status` every 15 s; map `online` → green "Thiết bị trực tuyến", `offline` → red "Thiết bị mất kết nối", `unknown` / error → grey "Chưa rõ trạng thái". Initial HTML text is neutral ("Đang tải...") — never "Mock data".
- **Numbers:** temperature and humidity shown with 1 decimal.
- **Time:** all labels via `toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })`.
- **Realtime vs history:** realtime keeps the last 20 MQTT points; selecting 1h/24h/7d stops appending live points to the chart (cards keep updating) and loads history; back to Realtime clears the chart.
- **MQTT payload safety:** ignore non-JSON or non-numeric payloads instead of throwing.
- **Admin-only UI:** rule card and control buttons hidden unless `role === 'admin'`; the backend still enforces 403, so hiding is UX only.
- **CDN pins:** `bootstrap@5.3.0`, `chart.js@4.4.1`, `mqtt@5.10.1` (exact versions; verify they load before committing).

## Git / PR flow

Branch from latest `origin/master` per unit; small commits; push; open PR; **never merge, never force-push**.

1. `feat/fe-remove-mock` — T4 + api.js + jsdom test setup (due 18/11).
2. `feat/fe-auth-guard` — page guard, logout, 429 message.
3. `feat/fe-rules-card` — U6.
4. `feat/fe-history-control` — T1 + T3.
5. `feat/fe-responsive` — layout fixes found during the phone check.

Later branches may depend on earlier unmerged PRs; if so, branch from the previous feature branch and say so in the PR body.

## Verification before each PR

- `npm test` passes (backend tests need local Mongo running).
- Manual check on local backend in Chrome: login, badge, history, admin card, control 409, no console errors, `grep` shows no `generateFakeData|toggleDevice|Mock` and no real password in the diff.

## Settled after builder check (Claude's calls unless noted)

- **Test location:** `tests/frontend/*.test.js` at repo root (not under `Frontend/`, which Express serves publicly). `npm test` becomes `node --test Backend/tests/ tests/frontend/`. jsdom tests need no Mongo.
- **PR1 scope:** `apiFetch` 401 → redirect to `login.html` ships in PR1, and the dashboard redirects to login when no token is stored (needed for the badge call anyway). PR2 keeps logout button, 429 message on login, and token-expiry handling. PRs 2–5 branch from the previous feature branch until merged.
- **Threshold colours:** temperature card orange at > `fan_temp_threshold`, red at > `critical_temp_threshold`; humidity red at > `humidity_alert_threshold` (same strict comparison as the backend rule engine); leak red when `water_leak` true.
- **Word length (from iot_instruct.txt):** Ch2 WebSocket ~1 page, Ch3 UI design ~1.5 pages, Ch4 frontend ~1.5 pages. Format = the existing `IoT_BaoCao_Tuan.docx` styles; replace yellow `[Tuấn viết ...]` notes; every figure has a caption below; no invented numbers.
- **Control UI (Tuấn approved option B):** one admin-only form with two selects (Quạt ON/OFF, Còi ON/OFF) and a "Gửi lệnh" button; every request sends both `fan` and `alarm`. The UI never claims relay state; it shows only "Lệnh gần nhất: quạt X, còi Y (cmd_id …)" from the server response. 409 → "Đang ở chế độ tự động…", 503 → "Mất kết nối MQTT…", 403 → "Cần quyền admin". Mode badge (auto/manual) read from `GET /api/rules`.

## Left to the builder

Exact markup / CSS, polling interval tuning, wording of Vietnamese messages.

## Update 2026-11-26: React adopted

The non-goal "No React/Tailwind migration" is superseded. With the defense moved to 3/12, Tuấn chose to rebuild the dashboard in React (Tailwind still out; Bootstrap kept).

- **Where:** `frontend-react/` (Vite 5 + React 18, own `package.json`, exact pinned versions). `Frontend/` and `tests/frontend/` stay untouched and keep passing, as a fallback.
- **Behaviour:** full parity with `Frontend/` (same localStorage keys, DOM ids, Vietnamese messages, 401/409/429/503 handling, badge precedence, no fake data). Tests ported to Vitest + Testing Library in `frontend-react/tests/`.
- **Secrets:** MQTT config is still the runtime `config.js` (`window.RACK_CONFIG`), loaded as a classic script; never bundled, never a `VITE_*` env.
- **Deploy:** `frontend-react/dist/` is committed (EC2 has no build step). Backend serves it when `FRONTEND_DIR=frontend-react/dist`; `GET /config.js` falls back to `Frontend/config.js`. Without the variable nothing changes. Steps in `docs/deploy.md` section 10c.
- **Routing:** `HashRouter` (`#/login`, `#/`), so no backend SPA fallback.
- **New features after parity:** toast for network/5xx errors, CSV export of loaded history, dark mode (`data-bs-theme`, saved in localStorage), device online/offline events panel from the existing `events[]` of `GET /api/device/status`. None needs a backend change.
- **Plan:** `docs/superpowers/plans/2026-11-26-frontend-react.md`; stacked PRs #12 onward.
