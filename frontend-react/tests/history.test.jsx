import { describe, it, expect } from 'vitest';
import { waitFor, act, fireEvent } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { chartState } from './helpers/chartMock.jsx';

const TOPIC = 'rack01/telemetry';
const CONFIG = {
  mqttUrl: 'wss://example.test/mqtt',
  mqttUsername: 'u',
  mqttPassword: 'p',
  telemetryTopic: TOPIC,
};
const USER = { token: 't', role: 'user' };
const EMPTY_MSG = 'Chưa có dữ liệu trong khoảng này';
const ERROR_MSG = 'Không tải được lịch sử';

function rows() {
  return [
    { temperature: 25.04, humidity: 50.06, water_leak: false, timestamp: '2026-11-17T00:00:00Z' },
    { temperature: 26, humidity: 51, water_leak: false, timestamp: '2026-11-17T01:00:00Z' },
  ];
}

const byId = (id) => document.getElementById(id);
const btn = (range) => document.querySelector(`button[data-range="${range}"]`);
const msg = () => byId('historyMsg').textContent;
const labels = () => Array.from(chartState.props.data.labels);
const temps = () => Array.from(chartState.props.data.datasets[0].data);
const hums = () => Array.from(chartState.props.data.datasets[1].data);

function setup(routes = {}) {
  window.RACK_CONFIG = { ...CONFIG };
  const calls = installFetch(routes);
  const utils = renderApp({ storage: USER });
  return { calls, ...utils };
}

function emitLive(payload) {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(text));
  });
}
const live = (t, h) => emitLive({ temperature: t, humidity: h, water_leak: false });

async function click(range) {
  await act(async () => {
    fireEvent.click(btn(range));
  });
}

function deferredHistory() {
  const pending = {};
  const route = (range) => () =>
    new Promise((resolve) => {
      pending[range] = (body, status = 200) => resolve({ status, body });
    });
  return { pending, route };
}

describe('range buttons', () => {
  it('exist with Vietnamese text, Realtime active', () => {
    setup();
    expect(btn('realtime')).toHaveTextContent('Realtime');
    expect(btn('1h')).toHaveTextContent('1 giờ');
    expect(btn('24h')).toHaveTextContent('24 giờ');
    expect(btn('7d')).toHaveTextContent('7 ngày');
    expect(btn('realtime')).toHaveClass('active');
    expect(document.querySelectorAll('button[data-range].active')).toHaveLength(1);
  });

  it('active button gets class active (only one)', async () => {
    setup({ 'GET /api/history?range=24h': { status: 200, body: rows() } });
    await click('24h');
    await waitFor(() => expect(labels()).toHaveLength(2));
    expect(btn('24h')).toHaveClass('active');
    expect(btn('realtime')).not.toHaveClass('active');
    expect(btn('1h')).not.toHaveClass('active');
    expect(btn('7d')).not.toHaveClass('active');
  });

  it('historyMsg is a block element', () => {
    setup();
    expect(byId('historyMsg')).toHaveClass('d-block');
  });

  it('shows the hint text about wheel zoom', () => {
    setup();
    expect(
      document.body.textContent.includes(
        'Lăn chuột trên biểu đồ để phóng to tại con trỏ, kéo để di chuyển, nhấp đúp để đặt lại.'
      )
    ).toBe(true);
  });
});

describe('realtime buffer', () => {
  it('keeps the last 20 realtime points', () => {
    setup();
    for (let i = 0; i < 25; i += 1) live(20 + i, 50);
    expect(labels()).toHaveLength(20);
    expect(temps()).toHaveLength(20);
    expect(hums()).toHaveLength(20);
    expect(temps()[19]).toBe(44);
  });

  it('identical consecutive readings are both added', () => {
    setup();
    live(30, 40);
    live(30, 40);
    expect(labels()).toHaveLength(2);
  });

  it('sensor-error packet adds a null point', () => {
    setup();
    live(30, 40);
    emitLive({ sensor_error: 'dht22', water_leak: false });
    expect(labels()).toHaveLength(2);
    expect(temps()).toEqual([30, null]);
    expect(hums()).toEqual([40, null]);
  });

  it('clicking Realtime while already realtime keeps the points', async () => {
    setup();
    live(30, 40);
    live(31, 41);
    await click('realtime');
    expect(labels()).toHaveLength(2);
    expect(temps()).toEqual([30, 31]);
    expect(btn('realtime')).toHaveClass('active');
  });
});

describe('history ranges', () => {
  it('click 1h fetches /api/history?range=1h and draws rounded values', async () => {
    const { calls } = setup({ 'GET /api/history?range=1h': { status: 200, body: rows() } });
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(2));
    expect(calls.some((c) => c.method === 'GET' && c.url === '/api/history?range=1h')).toBe(true);
    expect(temps()).toEqual([25, 26]);
    expect(hums()).toEqual([50.1, 51]);
    expect(msg()).toBe('');
  });

  it('labels use Vietnam time', async () => {
    setup({
      'GET /api/history?range=1h': { status: 200, body: [rows()[0]] },
      'GET /api/history?range=24h': { status: 200, body: [rows()[0]] },
    });
    // Trục x là thời gian (ms); nhãn giờ VN do ticks.callback định dạng.
    const tick = (v) => chartState.props.options.scales.x.ticks.callback(v);
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(1));
    expect(tick(labels()[0])).toContain('07:00');
    await click('24h');
    await waitFor(() => expect(labels()).toHaveLength(1));
    expect(tick(labels()[0])).toContain('07:00');
    expect(tick(labels()[0])).toContain('17');
  });

  it('history mode ignores live points for the chart but updates the cards', async () => {
    setup({ 'GET /api/history?range=1h': { status: 200, body: rows() } });
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(2));
    live(33, 44);
    expect(labels()).toHaveLength(2);
    expect(temps()).toHaveLength(2);
    expect(byId('currentTemp')).toHaveTextContent('33.0 °C');
    expect(byId('currentHum')).toHaveTextContent('44.0 %');
  });

  it('back to realtime clears the chart and resumes appending', async () => {
    setup({ 'GET /api/history?range=1h': { status: 200, body: rows() } });
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(2));
    await click('realtime');
    expect(labels()).toHaveLength(0);
    expect(temps()).toHaveLength(0);
    expect(hums()).toHaveLength(0);
    expect(btn('realtime')).toHaveClass('active');
    live(30, 40);
    expect(labels()).toHaveLength(1);
    expect(temps()).toEqual([30]);
  });

  it('empty history shows the empty message', async () => {
    setup({ 'GET /api/history?range=7d': { status: 200, body: [] } });
    await click('7d');
    await waitFor(() => expect(msg()).toBe(EMPTY_MSG));
    expect(labels()).toHaveLength(0);
  });

  it('all rows invalid shows the empty message', async () => {
    const bad = [
      { temperature: null, humidity: null, timestamp: '2026-11-17T00:00:00Z' },
      { temperature: 'x', humidity: 'y', timestamp: '2026-11-17T01:00:00Z' },
    ];
    setup({ 'GET /api/history?range=1h': { status: 200, body: bad } });
    await click('1h');
    await waitFor(() => expect(msg()).toBe(EMPTY_MSG));
    expect(labels()).toHaveLength(0);
  });

  it('row with null temperature becomes a gap', async () => {
    const mixed = [
      { temperature: 25, humidity: 50, timestamp: '2026-11-17T00:00:00Z' },
      {
        temperature: null,
        humidity: null,
        water_leak: true,
        sensor_error: 'dht22',
        timestamp: '2026-11-17T00:30:00Z',
      },
      { temperature: 26, humidity: 51, timestamp: '2026-11-17T01:00:00Z' },
    ];
    setup({ 'GET /api/history?range=1h': { status: 200, body: mixed } });
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(3));
    expect(temps()).toEqual([25, null, 26]);
    expect(hums()).toEqual([50, null, 51]);
    expect(msg()).toBe('');
  });

  it.each([
    ['400', { status: 400, body: { error: 'x' } }],
    ['500', { status: 500, body: { error: 'x' } }],
    ['network failure', { reject: true }],
  ])('%s shows Không tải được lịch sử and empties the chart', async (_name, failRoute) => {
    setup({
      'GET /api/history?range=1h': { status: 200, body: rows() },
      'GET /api/history?range=24h': failRoute,
    });
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(2));
    await click('24h');
    await waitFor(() => expect(msg()).toBe(ERROR_MSG));
    expect(labels()).toHaveLength(0);
    expect(temps()).toHaveLength(0);
    expect(hums()).toHaveLength(0);
  });

  it('message is cleared on success with data and on realtime', async () => {
    setup({
      'GET /api/history?range=7d': { status: 200, body: [] },
      'GET /api/history?range=1h': { status: 200, body: rows() },
    });
    await click('7d');
    await waitFor(() => expect(msg()).toBe(EMPTY_MSG));
    await click('1h');
    await waitFor(() => expect(msg()).toBe(''));
    expect(labels()).toHaveLength(2);
    await click('7d');
    await waitFor(() => expect(msg()).toBe(EMPTY_MSG));
    await click('realtime');
    expect(msg()).toBe('');
  });

  it('stale response is ignored (latest click wins)', async () => {
    const { pending, route } = deferredHistory();
    setup({
      'GET /api/history?range=1h': route('1h'),
      'GET /api/history?range=24h': route('24h'),
    });
    await click('1h');
    await click('24h');
    await act(async () => {
      pending['24h']([rows()[1]]);
    });
    await waitFor(() => expect(labels()).toHaveLength(1));
    await act(async () => {
      pending['1h'](rows());
    });
    expect(labels()).toHaveLength(1);
    expect(temps()).toEqual([26]);
    expect(btn('24h')).toHaveClass('active');
  });

  it('stale response does not draw after switching to realtime', async () => {
    const { pending, route } = deferredHistory();
    setup({ 'GET /api/history?range=1h': route('1h') });
    await click('1h');
    await click('realtime');
    await act(async () => {
      pending['1h'](rows());
    });
    expect(labels()).toHaveLength(0);
    expect(msg()).toBe('');
    expect(btn('realtime')).toHaveClass('active');
  });
});

describe('chart options and zoom', () => {
  it('axes do not clip real readings', () => {
    setup();
    const { scales } = chartState.props.options;
    expect(scales.y.min).toBeUndefined();
    expect(scales.y.max).toBeUndefined();
    expect(scales.y.suggestedMin).toBe(20);
    expect(scales.y.suggestedMax).toBe(50);
    expect(scales.y1.min).toBe(0);
    expect(scales.y1.max).toBe(100);
    expect(scales.y1.suggestedMin).toBeUndefined();
    expect(scales.y1.suggestedMax).toBeUndefined();
  });

  it('datasets use monotone interpolation', () => {
    setup();
    const { datasets } = chartState.props.data;
    expect(datasets).toHaveLength(2);
    for (const ds of datasets) expect(ds.cubicInterpolationMode).toBe('monotone');
  });

  it('enables wheel zoom and pan on the x axis with a minimum range', () => {
    setup();
    const zoom = chartState.props.options.plugins.zoom;
    expect(zoom.zoom.wheel.enabled).toBe(true);
    expect(zoom.zoom.mode).toBe('x');
    expect(zoom.pan).toMatchObject({ enabled: true, mode: 'x' });
    expect(zoom.limits.x.minRange).toBe(10000);
  });

  it('switching range resets zoom', async () => {
    setup({ 'GET /api/history?range=1h': { status: 200, body: rows() } });
    await click('1h');
    await waitFor(() => expect(labels()).toHaveLength(2));
    expect(chartState.resetZoom.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('double-click on the chart resets zoom', () => {
    setup();
    expect(chartState.resetZoom).not.toHaveBeenCalled();
    fireEvent.doubleClick(document.querySelector('.chart-box'));
    expect(chartState.resetZoom).toHaveBeenCalledTimes(1);
  });

  it('works when resetZoom is missing', async () => {
    setup({ 'GET /api/history?range=1h': { status: 200, body: rows() } });
    chartState.resetZoom = null;
    await expect(click('1h')).resolves.not.toThrow();
    await waitFor(() => expect(labels()).toHaveLength(2));
    expect(() => fireEvent.doubleClick(document.querySelector('.chart-box'))).not.toThrow();
  });
});
