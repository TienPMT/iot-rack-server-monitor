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

export function buildChartOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      y: { type: 'linear', position: 'left', suggestedMin: 20, suggestedMax: 50, title: { display: true, text: 'Nhiệt độ (°C)' } },
      y1: { type: 'linear', position: 'right', min: 0, max: 100, title: { display: true, text: 'Độ ẩm (%)' }, grid: { drawOnChartArea: false } },
    },
    plugins: {
      zoom: {
        zoom: { wheel: { enabled: true, speed: 0.1 }, pinch: { enabled: true }, mode: 'x' },
        pan: { enabled: true, mode: 'x' },
        limits: { x: { minRange: 3 } },
      },
    },
  };
}
