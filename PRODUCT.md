# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Rack operator** (primary in real use): the person responsible for one server rack (Node 01). Opens the dashboard often, on desktop and on a phone, to answer one question first: is the rack safe right now? Then acts: switches mode, adjusts thresholds, turns fan or alarm on/off (admin only).
- **Thesis defense panel** (primary on 2026-12-03): lecturers watching a live demo on a projector. They must understand within seconds what the system monitors, that data is live, and that it protects the rack automatically.
- Two roles: `admin` (sees rule configuration and device control) and `user` (read-only monitoring).

## Product Purpose

Student IoT project "Giám sát tủ Rack máy chủ". An ESP32 node in the rack measures temperature, humidity and water leak and publishes over MQTT. A Node/Express backend stores history in MongoDB, evaluates protection rules and sends fan/alarm/power commands back to the node. The web dashboard shows live readings, history and device state, and lets admins configure rules and control devices.

Success: the operator sees the rack's state at a glance and trusts it; the panel sees a working, coherent end-to-end system.

## Positioning

Not a generic sensor chart: the rack protects itself. All four are first-class and must be visible in the UI:

1. **Automatic protection**: rules switch the fan on above a temperature threshold, raise alarms on water leak / high humidity, and can cut power at a critical temperature; mode Tự động vs Thủ công.
2. **Water-leak warning**: the biggest physical risk to a rack; leak state must be the most prominent alarm.
3. **Realtime over MQTT**: readings arrive live from the ESP32; device online/offline and MQTT connection state are always shown.
4. **History and export**: 1h / 24h / 7d history chart with zoom, CSV export for reports.

## Operating Context

- Single rack, single node (`rack01`). Data from MQTT topic `rack01/telemetry` (browser subscribes read-only over WSS); REST API under `/api` (login, register, rules, control, history, device status and events).
- Used on desktop and phone (375 px width must work well), and on a projector during the defense.
- Interface language: Vietnamese. Times in Vietnam timezone.

## Capabilities and Constraints

- Stack: React 18 + Vite in `frontend-react/`, **Bootstrap 5 must be kept**. Chart.js with zoom plugin. Built `dist/` is committed because the EC2 server has no build step.
- Must stay consistent with the written report (Tuấn's section "Thiết kế giao diện", `docs/bao-cao/phan-viec/IoT_BaoCao_Tuan.docx`): login page + dashboard; header with device badge (trực tuyến / mất kết nối / chưa rõ), mode badge, MQTT state, role, logout; three metric cards (nhiệt độ, độ ẩm, rò nước) showing `--` until a real reading; temperature turns orange above the fan threshold and red above the danger threshold, humidity red above its alert threshold, thresholds come from the server rules; admin-only rules card (3 thresholds, 4 rule toggles, mode select) and control card (fan + alarm select, "Gửi lệnh", shows only server-confirmed commands with cmd_id, 409 in auto mode); history chart with Realtime / 1 giờ / 24 giờ / 7 ngày.
- The control card must not claim actual relay state: no API reports it.
- No power-measurement data exists; do not show power readings.
- Deadline: defense on 2026-12-03.

## Evidence on Hand

- Real data only comes from the device and backend. Screenshots in the report use test messages sent to a public broker, labeled as such. Never present demo or fabricated numbers as real rack readings.

## Product Principles

1. Safety state first: the answer to "is the rack safe?" is readable before anything else.
2. Never guess device state: show only what the device or server confirmed, and say when data is stale or missing.
3. Thresholds come from the server rules, never hard-coded.
4. Same structure as the report, so the defense and the document tell one story.
5. Works on a phone and on a projector.
