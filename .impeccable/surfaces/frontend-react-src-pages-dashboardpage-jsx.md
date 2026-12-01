---
version: 1
slug: "frontend-react-src-pages-dashboardpage-jsx"
primary_target: "frontend-react/src/pages/DashboardPage.jsx"
related_targets: ["frontend-react/src/pages/LoginPage.jsx"]
---

# Dashboard (frontend-react)

Scope: React dashboard + login (`frontend-react/src`). Mode: Operate.
Audience: rack operator (desktop + phone) and the defense panel on a projector in a lit room. Task: know at a glance whether the rack is safe, see why, act (admin).
Constraints: Bootstrap 5 kept; Vietnamese; thresholds from server rules; never claim relay state; no fake data shown as real; keep every element id the tests use.

## Direction contract

THESIS: The category standard played straight, at the craft level of Grafana panels and Vercel/Linear admin screens (user took the standing exit, 2026-12-01: "tham khảo các trang nhiều người dùng", chose Grafana + Vercel/Linear). Refuses the previous railway-board costume and any neon IoT look.

OWN-WORLD: Light by default (projector in a lit room): canvas #fafafa, panels #ffffff, 1px border #e5e5e5, radius 8px, faint shadow 0 1px 2px rgba(0,0,0,.04). Text #171717, muted #525252. One accent blue #2563eb for actions and focus. Status: ok #15803d, warn #b45309, crit #dc2626 as text and 1px tinted borders. Dark theme in Grafana's register: canvas #111217, panel #181b1f, border #2c3235, text #d8d9da. Chart series Grafana classic: temperature #ff9830, humidity #5794f2. Inter (self-hosted, Vietnamese subset) everywhere, tabular numerals, Bootstrap Icons.

STORY: Header names the rack; a status strip states device, MQTT, mode and last reading as four quiet stat tiles; three stat panels give temperature, humidity, leak with threshold evidence; chart panel with range tabs; events and command latency in the right column; admin rules and control below.

FIRST VIEWPORT: 1440: 56px header (mark + title left; notify, theme, logout right), status strip of four tiles, alert banner when active, 3 stat panels in an 8-col left area with chart panel under them; right 4-col: event list panel then latency panel, normal flow (no sticky). Phone: header, strip as 2x2, metrics stacked, chart, events, latency, admin.

FORM: Canon (standing exit taken by the user), references Grafana + Vercel/Linear. seed: none (pinned) — "Giao diện mới nên giống phong cách sản phẩm nào nhất? Grafana, Vercel / Linear"; header: "Header gọn + dải trạng thái".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
