import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import zoomPlugin from 'chartjs-plugin-zoom';
import { formatVnTime, formatVnDateTime, isFiniteNumber } from './format.js';
import { gapThresholdMs } from './history.js';

// Màu ngưỡng theo token DESIGN.md: state-warn-band (quạt), state-crit (nguy hiểm).
export const THRESHOLD_WARN = '#e8890c';
export const THRESHOLD_CRIT = '#c62828';

// Vẽ đường ngang nét đứt mảnh tại các ngưỡng nhiệt độ (trục y), nhãn Barlow Condensed ở mép phải; không đổ bóng.
export const thresholdLinesPlugin = {
  id: 'thresholdLines',
  afterDatasetsDraw(chart, _args, opts) {
    const lines = opts && opts.lines;
    if (!Array.isArray(lines) || lines.length === 0) return;
    const { ctx, chartArea, scales } = chart;
    const y = scales && scales.y;
    if (!y || !chartArea) return;
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1;
    ctx.font = "600 12px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    lines.forEach((line) => {
      const py = y.getPixelForValue(line.value);
      if (!isFiniteNumber(py) || py < chartArea.top || py > chartArea.bottom) return;
      ctx.strokeStyle = line.color;
      ctx.fillStyle = line.color;
      ctx.beginPath();
      ctx.moveTo(chartArea.left, py);
      ctx.lineTo(chartArea.right, py);
      ctx.stroke();
      if (line.label) ctx.fillText(line.label, chartArea.right - 4, py - 2);
    });
    ctx.restore();
  },
};

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, zoomPlugin, thresholdLinesPlugin);

// thresholds: { fan, critical } (°C) lấy từ /api/rules; thiếu hoặc không hữu hạn thì bỏ đường đó.
export function thresholdLines(thresholds) {
  const t = thresholds || {};
  const lines = [];
  if (isFiniteNumber(t.fan)) lines.push({ value: t.fan, label: `Quạt ${t.fan} °C`, color: THRESHOLD_WARN });
  if (isFiniteNumber(t.critical)) lines.push({ value: t.critical, label: `Nguy hiểm ${t.critical} °C`, color: THRESHOLD_CRIT });
  return lines;
}

// Theo createChart() của Frontend/app.js; màu theo bảng giờ tàu (xanh men = nhiệt độ, xanh xám = độ ẩm).
export const datasetStyles = [
  {
    label: 'Nhiệt độ (°C)',
    borderColor: '#2f5bd3',
    backgroundColor: 'rgba(47, 91, 211, 0.10)',
    borderWidth: 2,
    tension: 0.4,
    cubicInterpolationMode: 'monotone',
    fill: true,
    yAxisID: 'y',
  },
  {
    label: 'Độ ẩm (%)',
    borderColor: '#7a8cb5',
    backgroundColor: 'rgba(122, 140, 181, 0.08)',
    borderWidth: 2,
    tension: 0.4,
    cubicInterpolationMode: 'monotone',
    fill: true,
    yAxisID: 'y1',
  },
];

const DARK_TICK = '#adb5bd';
const DARK_GRID = 'rgba(255,255,255,0.1)';

// Không cho phóng to hẹp hơn 10 giây (trục x tính bằng ms).
export const ZOOM_MIN_RANGE_MS = 10000;

// Nhãn thời gian theo giờ Việt Nam: realtime/1h chỉ giờ, 24h/7d kèm ngày.
export function timeFormatter(range) {
  return range === 'realtime' || range === '1h' ? formatVnTime : formatVnDateTime;
}

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const VN_OFFSET = 7 * HOUR;
const TICK_STEPS = [
  SEC, 2 * SEC, 5 * SEC, 10 * SEC, 15 * SEC, 30 * SEC,
  MIN, 2 * MIN, 5 * MIN, 10 * MIN, 15 * MIN, 30 * MIN,
  HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY,
];

// Mốc trục thời gian tròn (giây/phút/giờ/ngày) theo giờ Việt Nam, tối đa maxTicks mốc trong [min, max].
export function niceTimeTicks(min, max, maxTicks = 7) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];
  const span = max - min;
  const step = TICK_STEPS.find((s) => span / s <= maxTicks - 1) || Math.ceil(span / (maxTicks - 1) / DAY) * DAY;
  const first = Math.ceil((min + VN_OFFSET) / step) * step - VN_OFFSET;
  const ticks = [];
  for (let t = first; t <= max && ticks.length < maxTicks; t += step) ticks.push(t);
  return ticks;
}

// Nguyên nhân lỗi zoom cũ: trục x là category, plugin zoom lưu cửa sổ phóng to theo CHỈ SỐ điểm.
// Ở chế độ realtime mỗi lần đo mới dịch bộ đệm 20 điểm đi một ô, nên vùng vừa phóng to trôi mất sau vài giây.
// Nay trục x là linear theo thời gian (ms): cửa sổ zoom gắn với thời điểm, không trôi.
// onZoomChange(true) gọi sau mỗi lần người dùng zoom/pan (để bật nút "Đặt lại zoom").
export function buildChartOptions(theme = 'light', { range = 'realtime', onZoomChange, thresholds } = {}) {
  const dark = theme === 'dark';
  const tickGrid = dark ? { ticks: { color: DARK_TICK }, grid: { color: DARK_GRID } } : {};
  const titleColor = dark ? { color: DARK_TICK } : {};
  const fmt = timeFormatter(range);
  const changed = () => {
    if (onZoomChange) onZoomChange(true);
  };
  const lines = thresholdLines(thresholds);
  const topLine = lines.reduce((m, l) => Math.max(m, l.value), -Infinity);
  return {
    responsive: true,
    maintainAspectRatio: false,
    // Số: ngắt đường ở điểm null và ở khoảng cách lớn hơn ngưỡng (đơn vị ms của trục x).
    spanGaps: gapThresholdMs(range),
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: {
        type: 'linear',
        ...tickGrid,
        afterBuildTicks: (scale) => {
          const ticks = niceTimeTicks(scale.min, scale.max, 7);
          if (ticks.length) scale.ticks = ticks.map((value) => ({ value }));
        },
        ticks: {
          ...(tickGrid.ticks || {}),
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 7,
          callback: (value) => fmt(value),
        },
      },
      y: {
        type: 'linear',
        position: 'left',
        suggestedMin: 20,
        suggestedMax: lines.length ? Math.max(50, topLine + 5) : 50,
        title: { display: true, text: 'Nhiệt độ (°C)', ...titleColor },
        ...tickGrid,
      },
      y1: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 100,
        title: { display: true, text: 'Độ ẩm (%)', ...titleColor },
        ...tickGrid,
        grid: { ...(tickGrid.grid || {}), drawOnChartArea: false },
      },
    },
    plugins: {
      ...(dark ? { legend: { labels: { color: DARK_TICK } } } : {}),
      thresholdLines: { lines },
      tooltip: {
        callbacks: {
          title: (items) => (items && items.length ? fmt(items[0].parsed.x) : ''),
        },
      },
      zoom: {
        zoom: {
          wheel: { enabled: true, speed: 0.1 },
          pinch: { enabled: true },
          mode: 'x',
          onZoomComplete: changed,
        },
        pan: { enabled: true, mode: 'x', onPanComplete: changed },
        limits: { x: { min: 'original', max: 'original', minRange: ZOOM_MIN_RANGE_MS } },
      },
    },
  };
}
