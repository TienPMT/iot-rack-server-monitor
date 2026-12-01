import { isFiniteNumber } from './format.js';

export const LATENCY_PATH = '/api/metrics/latency?range=24h';
export const LATENCY_REFRESH_MS = 60000;

// ms -> "120 ms" | "1.20 s"; thiếu hoặc không hợp lệ -> "--".
export function formatMs(ms) {
  if (!isFiniteNumber(ms)) return '--';
  const rounded = Math.round(ms);
  if (rounded < 1000) return rounded + ' ms';
  return (ms / 1000).toFixed(2) + ' s';
}
