import { describe, it, expect, vi, afterEach } from 'vitest';
import { waitFor, act, fireEvent } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { historyToCsv, csvFileName } from '../src/lib/csv.js';

const CONFIG = {
  mqttUrl: 'wss://example.test/mqtt',
  mqttUsername: 'u',
  mqttPassword: 'p',
  telemetryTopic: 'rack01/telemetry',
};
const USER = { token: 't', role: 'user' };

function rows() {
  return [
    { temperature: 25, humidity: 50.1, water_leak: false, timestamp: '2026-11-17T00:00:00.000Z' },
    { temperature: 26, humidity: 51, water_leak: true, timestamp: '2026-11-17T01:00:00.000Z' },
  ];
}

const exportBtn = () => Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Xuất CSV');
const rangeBtn = (r) => document.querySelector(`button[data-range="${r}"]`);

function setup(routes = {}) {
  window.RACK_CONFIG = { ...CONFIG };
  installFetch(routes);
  return renderApp({ storage: USER });
}

async function click(el) {
  await act(async () => {
    fireEvent.click(el);
  });
}

afterEach(() => {
  delete URL.createObjectURL;
  delete URL.revokeObjectURL;
});

describe('historyToCsv', () => {
  it('starts with BOM, has header and CRLF line breaks', () => {
    const csv = historyToCsv(rows());
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('timestamp,thoi_gian_vn,temperature,humidity,water_leak');
    expect(lines).toHaveLength(3);
  });

  it('writes timestamp, Vietnam time, values and water_leak', () => {
    const line = historyToCsv(rows()).slice(1).split('\r\n')[1];
    expect(line).toContain('2026-11-17T00:00:00.000Z');
    expect(line).toContain('07:00:00');
    const cells = line.split(',');
    expect(cells.slice(-3)).toEqual(['25', '50.1', 'false']);
  });

  it('quotes cells containing commas or quotes and doubles quotes', () => {
    const csv = historyToCsv([{ temperature: 'a,b', humidity: 'say "hi"', water_leak: false, timestamp: '2026-11-17T00:00:00.000Z' }]);
    expect(csv).toContain('"a,b"');
    expect(csv).toContain('"say ""hi"""');
  });

  it('csvFileName follows rack01-history-<range>-YYYYMMDD-HHMM.csv', () => {
    expect(csvFileName('1h', new Date('2026-11-17T00:05:00Z'))).toMatch(/^rack01-history-1h-\d{8}-\d{4}\.csv$/);
  });
});

describe('Xuất CSV button', () => {
  it('is disabled in realtime', () => {
    setup();
    expect(exportBtn()).toBeDisabled();
  });

  it('is disabled when history is empty or errored', async () => {
    setup({
      'GET /api/history?range=7d': { status: 200, body: [] },
      'GET /api/history?range=24h': { status: 500, body: { error: 'x' } },
    });
    await click(rangeBtn('7d'));
    await waitFor(() => expect(document.getElementById('historyMsg').textContent).not.toBe(''));
    expect(exportBtn()).toBeDisabled();
    await click(rangeBtn('24h'));
    await waitFor(() => expect(document.getElementById('historyMsg').textContent).toBe('Không tải được lịch sử'));
    expect(exportBtn()).toBeDisabled();
  });

  it('click after 1h load downloads CSV', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const names = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      names.push(this.download);
    });
    setup({ 'GET /api/history?range=1h': { status: 200, body: rows() } });
    await click(rangeBtn('1h'));
    await waitFor(() => expect(exportBtn()).not.toBeDisabled());
    await click(exportBtn());
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = URL.createObjectURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('text/csv;charset=utf-8');
    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/^rack01-history-1h-\d{8}-\d{4}\.csv$/);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });
});
