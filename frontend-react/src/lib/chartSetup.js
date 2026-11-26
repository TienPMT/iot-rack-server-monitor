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

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, zoomPlugin);

// Copy từ createChart() của Frontend/app.js.
export const datasetStyles = [
  {
    label: 'Nhiệt độ (°C)',
    borderColor: '#dc3545',
    backgroundColor: 'rgba(220, 53, 69, 0.1)',
    borderWidth: 2,
    tension: 0.4,
    cubicInterpolationMode: 'monotone',
    fill: true,
    yAxisID: 'y',
  },
  {
    label: 'Độ ẩm (%)',
    borderColor: '#0d6efd',
    backgroundColor: 'rgba(13, 110, 253, 0.1)',
    borderWidth: 2,
    tension: 0.4,
    cubicInterpolationMode: 'monotone',
    fill: true,
    yAxisID: 'y1',
  },
];

const DARK_TICK = '#adb5bd';
const DARK_GRID = 'rgba(255,255,255,0.1)';

export function buildChartOptions(theme = 'light') {
  const dark = theme === 'dark';
  const tickGrid = dark ? { ticks: { color: DARK_TICK }, grid: { color: DARK_GRID } } : {};
  const titleColor = dark ? { color: DARK_TICK } : {};
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      ...(dark ? { x: { ...tickGrid } } : {}),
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
      zoom: {
        zoom: { wheel: { enabled: true, speed: 0.1 }, pinch: { enabled: true }, mode: 'x' },
        pan: { enabled: true, mode: 'x' },
        limits: { x: { minRange: 3 } },
      },
    },
  };
}
