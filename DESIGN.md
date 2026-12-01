---
name: Giám sát Tủ Rack Server
description: Dashboard IoT cho một tủ rack, đọc như bảng chỉ dẫn nhà ga
colors:
  enamel-plate: "#1d3f8f"
  signal-yellow: "#f2c200"
  platform-grey: "#e7eaee"
  board-white: "#ffffff"
  departure-board: "#14213d"
  board-line: "#2c3b5e"
  board-muted: "#a9b4cc"
  ink: "#14213d"
  ink-muted: "#4a5878"
  rule-grey: "#c9d0db"
  state-ok: "#17804a"
  state-warn-band: "#e8890c"
  state-warn-text: "#b45f06"
  state-crit: "#c62828"
  series-temperature: "#2f5bd3"
  series-humidity: "#7a8cb5"
typography:
  plate-title:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "1.85rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.01em"
  reading:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "3.6rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  board-label:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.06em"
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
rounded:
  plate: "4px"
  chip: "3px"
spacing:
  board-pad: "16px"
  gutter: "16px"
  plate-rule: "6px"
components:
  station-plate:
    backgroundColor: "{colors.enamel-plate}"
    textColor: "{colors.board-white}"
    typography: "{typography.plate-title}"
  board-head:
    backgroundColor: "{colors.enamel-plate}"
    textColor: "{colors.board-white}"
    typography: "{typography.board-label}"
    padding: "9px 16px"
  board-head-warn:
    backgroundColor: "{colors.state-warn-band}"
    textColor: "{colors.ink}"
  board-head-crit:
    backgroundColor: "{colors.state-crit}"
    textColor: "{colors.board-white}"
  event-board:
    backgroundColor: "{colors.departure-board}"
    textColor: "{colors.board-white}"
    rounded: "{rounded.plate}"
  status-chip:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.enamel-plate}"
    rounded: "{rounded.chip}"
  button-primary:
    backgroundColor: "{colors.enamel-plate}"
    textColor: "{colors.board-white}"
    rounded: "{rounded.plate}"
---

# Design System: Giám sát Tủ Rack Server

## Overview

The rack reads like a railway station. An enamel-blue name plate with a signal-yellow rule says where you are and what is running; every block is a white board under a blue name strip; everything that happened is posted on a dark departure board in a timetable's column rhythm (Giờ · Sự kiện · Trạng thái). Operate surface: Bootstrap 5 components and standard controls, the world only lends type, palette, density and the departure board.

## Colors

### Primary
Enamel plate `#1d3f8f` owns the shell: the sticky top plate, every board's name strip, primary buttons, focus of form controls. Signal yellow `#f2c200` appears only as the 6px rule under plates, text selection, focus outlines, the departure board's heading, and the mode badge.

### Neutral
Platform grey `#e7eaee` is the page ground; boards and inputs are white. Ink `#14213d` for text, `#4a5878` for evidence lines.

### Named Rules
- **State colours carry meaning only.** A board's name strip turns green (normal), amber band with dark ink (above fan threshold) or red (danger, water leak). Thresholds always come from the server rules.
- **Amber text is the dark amber** `#b45f06`; the bright band amber is never used for text on white.

## Typography

Barlow Condensed (self-hosted via `@fontsource`, Vietnamese subset) for plates, board labels, readings, badges, buttons and the departure board's time and status columns. Barlow for body and form text. Numerals are tabular everywhere.

### Hierarchy
Plate title 1.85rem/700 · reading 3.6rem/700 (2.8rem under 576px) · board label 1.2rem/600 uppercase, 0.06em tracking · body 1rem.

## Layout

`container-xl`. Desktop ≥1200px: left 8 columns hold the three metric boards then the history chart; right 4 columns hold the departure board, sticky under the plate. Admin rules (7) and control (5) below. Phone: plate stacks, the alert sign comes first, then boards in one column, chart, departure board.

## Elevation & Depth

Boards sit on a soft two-layer shadow (1px/2px + 6px/16px, ink at 6-8%). No glow, no glass, no hard offset shadows.

## Shapes

4px corners on boards and plates, 3px on chips and badges. Full borders only; no one-sided stripes.

## Components

### Station plate
Sticky header: plate mark (outlined rack icon), title, `ESP32 · rack01/telemetry`, role, theme toggle and logout as white outline buttons; second row of status: device badge, mode badge (yellow), MQTT chip with dot, last-reading chip.

### Boards
`.card` + `.board-head` strip as the first child (negative margins to the card edge). Metric boards: label strip, big reading, one evidence line (thresholds from rules).

### Departure board (signature)
`EventBoard`: dark board, yellow heading, table Giờ (HH:MM + dd/mm) · Sự kiện · Trạng thái (uppercase, toned ok/warn/crit/idle). Rows: device online/offline from the server (exact offline duration), alert onsets and server-confirmed manual commands (with cmd_id) observed in this session, labelled "Ghi trong phiên này". Never claims relay state.

### Alert sign
Bootstrap alert with a 2px full border in its state colour, uppercase condensed heading.

## Do's and Don'ts

### Do:
- Show evidence with every state: the number, the threshold, the time.
- Keep the report's block order and wording (titles, labels, button text).

### Don't:
- Don't add gauge rings, sparklines, glowing dots or neon on dark navy.
- Don't show fan/alarm relay state or any number the device or server did not send.
- Don't put an eyebrow/kicker above headings.
