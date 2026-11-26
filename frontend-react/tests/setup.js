import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { mqttMock } from './helpers/mqttMock.js';
import { chartState } from './helpers/chartMock.jsx';

vi.mock('mqtt', async () => ({ default: (await import('./helpers/mqttMock.js')).mqttMock }));
vi.mock('chartjs-plugin-zoom', () => ({ default: { id: 'zoom' } }));
vi.mock('react-chartjs-2', async () => ({ Line: (await import('./helpers/chartMock.jsx')).Line }));

beforeEach(() => {
  mqttMock.reset();
  chartState.reset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  document.documentElement.removeAttribute('data-bs-theme');
  window.location.hash = '';
  delete window.RACK_CONFIG;
  vi.restoreAllMocks();
});
