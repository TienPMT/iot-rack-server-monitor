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
import { formatVnTime, formatVnDateTime } from './format.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, zoomPlugin);

// Theo createChart() của Frontend/app.js; màu theo bảng màu IoT (cam = nhiệt độ, cyan = độ ẩm).
export const datasetStyles = [
  {
    label: 'Nhiệt độ (°C)',
    borderColor: '#f97316',
    backgroundColor: 'rgba(249, 115, 22, 0.12)',
    borderWidth: 2,
    tension: 0.4,
    cubicInterpolationMode: 'monotone',
    fill: true,
    yAxisID: 'y',
  },
  {
    label: 'Độ ẩm (%)',
    borderColor: '#06b6d4',
    backgroundColor: 'rgba(6, 182, 212, 0.12)',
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

// Nguyên nhân lỗi zoom cũ: trục x là category, plugin zoom lưu cửa sổ phóng to theo CHỈ SỐ điểm.
// Ở chế độ realtime mỗi lần đo mới dịch bộ đệm 20 điểm đi một ô, nên vùng vừa phóng to trôi mất sau vài giây.
// Nay trục x là linear theo thời gian (ms): cửa sổ zoom gắn với thời điểm, không trôi.
// onZoomChange(true) gọi sau mỗi lần người dùng zoom/pan (để bật nút "Đặt lại zoom").
export function buildChartOptions(theme = 'light', { range = 'realtime', onZoomChange } = {}) {
  const dark = theme === 'dark';
  const tickGrid = dark ? { ticks: { color: DARK_TICK }, grid: { color: DARK_GRID } } : {};
  const titleColor = dark ? { color: DARK_TICK } : {};
  const fmt = timeFormatter(range);
  const changed = () => {
    if (onZoomChange) onZoomChange(true);
  };
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: {
        type: 'linear',
        ...tickGrid,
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
        suggestedMax: 50,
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
