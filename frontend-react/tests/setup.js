import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { mqttMock } from './helpers/mqttMock.js';

vi.mock('mqtt', async () => ({ default: (await import('./helpers/mqttMock.js')).mqttMock }));

beforeEach(() => {
  mqttMock.reset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  window.location.hash = '';
  delete window.RACK_CONFIG;
  vi.restoreAllMocks();
});
