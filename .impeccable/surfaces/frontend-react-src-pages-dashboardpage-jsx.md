---
version: 1
slug: "frontend-react-src-pages-dashboardpage-jsx"
primary_target: "frontend-react/src/pages/DashboardPage.jsx"
related_targets: ["frontend-react/src/pages/LoginPage.jsx"]
---

# Dashboard (frontend-react)

Scope: React dashboard + login (`frontend-react/src`). Mode: Operate.
Audience: rack operator (desktop + phone) and the defense panel on a projector. Task: know at a glance whether the rack is safe, see why, act (admin).
Constraints: Bootstrap 5 kept; Vietnamese; same block order as the report (header, three metric cards, admin rules + control, history chart); thresholds from server rules; never claim relay state; no fake data shown as real.

## Direction contract

THESIS: The rack reads like a railway station: an enamel name plate states where you are and what is running, and everything that happened is posted on a departure board. Refuses the dark-navy neon "IoT dashboard" with glowing rings and sparklines.

OWN-WORLD: Cool platform-grey ground (#e7eaee), enamel blue plate #1d3f8f with a signal-yellow rule under it, white boards with a blue top rule, dark board #14213d for the event board with yellow heading and green/red/amber status words. Barlow Condensed for plates, labels and numerals (tabular), Barlow for body. Square-ish 4px corners, no glow, no gradients, no glass.

STORY: The visitor reads the plate (device, mode, MQTT, last reading), the three metric boards (number + evidence line: threshold and what the rule did), then the event board, which proves automatic protection happened (rule actions, confirmed commands with cmd_id, offline spans with exact durations). Admin sets rules and sends commands below; history chart with Realtime/1h/24h/7d, zoom, CSV.

FIRST VIEWPORT: 1440 wide: plate 86px full width with title left and status chips right; row of three metric boards (temp, humidity, leak) and the event board as a tall right column spanning two rows; history chart under the metric boards spanning three columns, header naming the first→last time in view, threshold lines dashed. Phone: plate stacks, an active alarm board comes first, then metrics, events, chart.

FORM: Grounded candidate 6 of 7 (railway station signage and departure board), seed:4f94ea986f37c2ab. Signature move: device and rule events set in a departure board's column rhythm (Giờ · Sự kiện · Trạng thái).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
