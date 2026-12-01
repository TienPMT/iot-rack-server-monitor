---
name: Giám sát Tủ Rack Server
description: Dashboard IoT cho một tủ rack, theo chuẩn Grafana và Vercel/Linear (canon)
colors:
  canvas: "#fafafa"
  panel: "#ffffff"
  border: "#e5e5e5"
  text: "#171717"
  muted: "#525252"
  hover: "#f5f5f5"
  track: "#f0f0f0"
  accent: "#2563eb"
  accent-hover: "#1d4ed8"
  ok: "#15803d"
  ok-tint: "#dcfce7"
  warn: "#b45309"
  warn-tint: "#fef3c7"
  crit: "#dc2626"
  crit-tint: "#fee2e2"
  crit-ink: "#b91c1c"
  dark-canvas: "#111217"
  dark-panel: "#181b1f"
  dark-border: "#2c3235"
  dark-text: "#d8d9da"
  dark-muted: "#9fa7b3"
  dark-hover: "#22252b"
  dark-track: "#0d0e12"
  dark-accent: "#5794f2"
  dark-accent-hover: "#73a5f5"
  dark-ok: "#73bf69"
  dark-warn: "#ff9830"
  dark-crit: "#f2495c"
  series-temperature: "#ff9830"
  series-humidity: "#5794f2"
  threshold-fan-light: "#b45309"
  threshold-critical-light: "#dc2626"
  threshold-fan-dark: "#ff9830"
  threshold-critical-dark: "#f2495c"
typography:
  header-title:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  panel-title:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  stat-value:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  caption:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  panel: "8px"
  control: "6px"
  pill: "999px"
spacing:
  panel-pad: "16px"
  gutter: "16px"
  header-height: "56px"
  panel-head-min: "44px"
components:
  app-header:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    typography: "{typography.header-title}"
    padding: "0 12px"
    height: "56px"
  status-tile:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "10px 14px"
  stat-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    typography: "{typography.stat-value}"
    rounded: "{rounded.panel}"
  stat-panel-warn:
    backgroundColor: "{colors.warn-tint}"
    textColor: "{colors.warn}"
  stat-panel-critical:
    backgroundColor: "{colors.crit-tint}"
    textColor: "{colors.crit}"
  panel-head:
    textColor: "{colors.text}"
    typography: "{typography.panel-title}"
    padding: "6px 16px"
    height: "44px"
  event-pill:
    backgroundColor: "{colors.track}"
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  alert-banner:
    backgroundColor: "{colors.crit-tint}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  segmented-range:
    backgroundColor: "{colors.track}"
    textColor: "{colors.muted}"
    rounded: "{rounded.panel}"
    padding: "2px"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
---

# Design System: Giám sát Tủ Rack Server

## Overview

Chuẩn của thể loại, làm cho đúng: một dashboard giám sát theo tay nghề của panel Grafana và màn quản trị Vercel/Linear. Nền xám nhạt, panel trắng viền 1px, bo 8px, một màu nhấn xanh, chữ Inter. Màu trạng thái (xanh lá, cam, đỏ) chỉ xuất hiện khi có ý nghĩa. Giao diện tối theo bảng màu Grafana. Hướng này do người dùng chọn ngày 2026-12-01 ("Giao diện mới nên giống phong cách sản phẩm nào nhất? Grafana, Vercel / Linear"), thay cho giao diện "Bảng giờ tàu" cũ (biển xanh men, vạch vàng, Barlow Condensed), vốn bị phản hồi là đè thẻ, màu chưa đẹp và header chật. Bề mặt vận hành: Bootstrap 5 giữ nguyên, token `--app-*` ghi đè biến Bootstrap trong `frontend-react/src/styles/style.css`; không thêm framework UI. Mặc định giao diện sáng (đọc rõ trên màn chiếu trong phòng sáng).

## Colors

Mọi token nằm ở `style.css` (`:root` / `[data-bs-theme="light"]` và `[data-bs-theme="dark"]`). Canvas JS (Chart.js) không đọc được CSS variable nên `lib/chartSetup.js` lặp lại các giá trị này trong `CHART_COLORS`.

### Giao diện sáng
- Nền trang `#fafafa`, panel `#ffffff`, viền `#e5e5e5`, chữ `#171717`, chữ mờ `#525252`, hover `#f5f5f5`, track (nền control, ô biểu tượng) `#f0f0f0`.
- Màu nhấn `#2563eb` (hover `#1d4ed8`), chữ trên nền nhấn `#ffffff`. Chỉ dùng cho nút chính, liên kết, focus và mục đang chọn.
- Trạng thái: bình thường `#15803d` (nền nhạt `#dcfce7`), cảnh báo `#b45309` (nền nhạt `#fef3c7`), nguy hiểm `#dc2626` (nền nhạt `#fee2e2`, chữ trên nền nhạt `#b91c1c`).

### Giao diện tối (Grafana)
- Nền trang `#111217`, panel `#181b1f`, viền `#2c3235`, chữ `#d8d9da`, chữ mờ `#9fa7b3`, hover `#22252b`, track `#0d0e12`.
- Màu nhấn `#5794f2` (hover `#73a5f5`), chữ trên nền nhấn `#111217`.
- Trạng thái: bình thường `#73bf69`, cảnh báo `#ff9830`, nguy hiểm `#f2495c`; nền nhạt là chính màu đó ở độ đục 14-16%.

### Biểu đồ
- Chuỗi kiểu Grafana cổ điển, giống nhau ở cả hai giao diện: nhiệt độ `#ff9830`, độ ẩm `#5794f2` (nền dưới đường 8%).
- Lưới và nhãn trục theo giao diện: sáng `#e5e5e5` / `#525252`, tối `#2c3235` / `#9fa7b3`.
- Đường ngưỡng nét đứt: quạt sáng `#b45309`, tối `#ff9830`; nguy hiểm sáng `#dc2626`, tối `#f2495c`. Giá trị ngưỡng luôn lấy từ `/api/rules`.

### Named Rules
- **Màu trạng thái chỉ mang nghĩa.** Xanh lá, cam, đỏ chỉ ở chấm trạng thái, giá trị số đo vượt ngưỡng, viền panel theo mức, banner cảnh báo và pill sự kiện. Không dùng để trang trí.
- **Một màu nhấn.** Xanh `#2563eb` / `#5794f2` là màu duy nhất không mang nghĩa trạng thái.

## Typography

Inter, tự host qua `@fontsource/inter` (400/500/600/700, bộ chữ tiếng Việt, không CDN). Dự phòng `system-ui`. Chữ số tabular trên toàn trang (`font-variant-numeric: tabular-nums`).

### Hierarchy
- Tiêu đề header: 16px / 600 / -0.01em (14px dưới 576px).
- Tiêu đề panel: 14px / 600.
- Giá trị số đo (stat): 2.5rem / 600 / -0.02em, 2.25rem dưới 576px; giá trị rò nước 1.75rem (1.5rem trên điện thoại).
- Thân bài: 0.9375rem (15px) / 400; giá trị ô trạng thái 15px / 600 (14px trên điện thoại).
- Chú thích và bảng: 12-13px, màu mờ; nhãn cột bảng 12px / 500.

## Layout

`container-xl`, khoảng cách `g-3` (16px). Thứ tự từ trên xuống: header 56px, dải trạng thái 4 ô, banner cảnh báo (khi có), vùng chính. Màn ≥1200px: cột trái 8/12 chứa 3 ô số đo rồi panel biểu đồ; cột phải 4/12 chứa bảng sự kiện rồi thẻ độ trễ lệnh, theo luồng bình thường (không sticky, để bảng sự kiện không đè thẻ độ trễ). Bên dưới (admin): quy tắc 7/12 và điều khiển 5/12. Điện thoại: dải trạng thái 2x2 (ẩn ô biểu tượng, giá trị 14px một dòng), số đo xếp một cột, rồi biểu đồ, bảng sự kiện, độ trễ, admin. Điểm ngắt: 576px, 768px, 1200px.

## Elevation & Depth

Panel phẳng: viền 1px và bóng rất nhẹ `0 1px 2px rgba(0,0,0,0.04)`. Giao diện tối không bóng, chỉ viền. Không glow, không kính, không gradient. Mục đang chọn của điều khiển phân đoạn nổi bằng viền 1px và bóng `0 1px 2px rgba(0,0,0,0.06)`.

## Shapes

Panel, ô trạng thái, banner, điều khiển phân đoạn: bo 8px. Nút, ô nhập, mục phân đoạn, ô biểu tượng header: 6px. Pill sự kiện: 999px. Chấm trạng thái: tròn 8px. Luôn viền đủ bốn cạnh; không vạch một bên.

## Components

### App header
`.app-header` dính trên cùng, cao 56px, nền panel, viền dưới 1px. Trái: ô logo 28px nền nhấn (biểu tượng rack) và `<h1 class="app-title">`. Phải: vai trò (từ 768px), nút thông báo, nút đổi giao diện, nút đăng xuất kiểu ghost (nền trong, chữ mờ, hover nền `hover`). Dưới 576px nút chỉ còn biểu tượng, nhãn vẫn nằm trong cây truy cập. Header không chứa trạng thái thiết bị: phần đó thuộc dải trạng thái.

### Status strip tile
`#statusStrip`: bốn ô `.stat-tile` (Thiết bị, MQTT, Chế độ, Lần cuối nhận), panel trắng viền 1px bo 8px, đệm 10px 14px. Mỗi ô: ô biểu tượng 32px (nền track, viền, biểu tượng mờ), chấm trạng thái 8px (ok / warn / crit / idle), giá trị 15px / 600 và một dòng chú thích 12px mờ, cắt bằng dấu ba chấm. Id giá trị giữ nguyên: `deviceBadge`, `mqttStatus`, `modeBadge`, `lastSeen`.

### Stat panel
Ô số đo (`.metric-board`): panel với `panel-head` (biểu tượng và nhãn), giá trị 2.5rem và một dòng bằng chứng (ngưỡng từ rules). Mức theo ngưỡng: bình thường giữ panel trắng; cảnh báo `level-warn` và nguy hiểm `level-critical` đổi viền đủ bốn cạnh sang `warn` / `crit` và nền sang màu nhạt tương ứng, viền chân panel-head nhạt đi. Rò nước nguy hiểm: chữ đỏ nhấp nháy `steps(1,end)` 1s, tắt khi `prefers-reduced-motion`.

### Panel head
`.panel-head`: cao tối thiểu 44px, đệm 6px 16px, viền dưới 1px, tiêu đề 14px / 600 bên trái (biểu tượng 15px mờ), công cụ bên phải (điều khiển phân đoạn, nút). Wrap khi hẹp.

### Event table and pills
`EventBoard` là panel sáng chứa `.event-table` 13px: cột Giờ (HH:MM, ngày dd/mm nhỏ bên dưới, mờ) · Sự kiện · Trạng thái (căn phải). Trạng thái là pill 12px / 500, bo 999px: ok (nền `ok-tint`, chữ `ok`), warn, crit (chữ `crit-ink`), idle (nền track, chữ mờ). Hàng gồm online/offline do máy chủ ghi (có thời lượng mất kết nối), cảnh báo vừa bắt đầu và lệnh tay máy chủ đã xác nhận (kèm cmd_id) trong phiên này, ghi rõ "Ghi trong phiên này". Không bao giờ nói trạng thái relay.

### Alert banner
`.rack-alert` (Bootstrap alert): viền 1px đủ bốn cạnh và nền nhạt theo mức (đỏ cho nguy hiểm, cam cho cảnh báo), bo 8px, biểu tượng đầu dòng, tiêu đề 14px / 600, danh sách lý do bên dưới. Nằm trên vùng chính, trên các panel.

### Segmented range control
`.segmented` (nhóm nút Realtime / 1h / 24h / 7d): nền track, viền 1px, bo 8px, đệm 2px; mục đang chọn (`.active`) nổi lên nền panel với viền và bóng nhẹ, mục còn lại chữ mờ. Đặt trong panel-head của biểu đồ.

### Chart panel
Biểu đồ Chart.js trục x tuyến tính theo thời gian (ms, giờ Việt Nam), hai trục y (nhiệt độ trái, độ ẩm phải), đường ngưỡng nét đứt, ngắt đường khi mất dữ liệu, zoom và pan, nút "Đặt lại zoom", chip thống kê có ô màu 8px cùng màu chuỗi. Cao 400px (60vh, 240-320px trên điện thoại).

## Do's and Don'ts

### Do:
- Cho mỗi trạng thái đi kèm bằng chứng: con số, ngưỡng, thời điểm.
- Viền đủ bốn cạnh, nền nhạt cùng màu cho panel theo mức.
- Dùng token `--app-*`; thêm giao diện thì thêm cả hai theme.
- Giữ nguyên mọi id mà test dùng (`deviceBadge`, `mqttStatus`, `modeBadge`, `lastSeen`, `statusStrip`, `userRole`, `logoutBtn`, `adminPanels`, `staleNote`...).
- Giữ nguyên chữ tiêu đề, nhãn và nút theo báo cáo.

### Don't:
- Không vạch màu một bên (side stripe) cho panel, banner hay hàng.
- Không glow, không gradient, không kính mờ, không neon trên nền tối.
- Không eyebrow hay kicker phía trên tiêu đề.
- Không vòng gauge, không sparkline.
- Không hiện trạng thái relay quạt/còi hay bất kỳ con số nào thiết bị hoặc máy chủ không gửi; không bịa số liệu (không có thẻ điện năng).
- Không dùng sticky cho cột phải (đã gây đè thẻ độ trễ).
- Không thêm font hoặc khung UI khác ngoài Inter và Bootstrap.
