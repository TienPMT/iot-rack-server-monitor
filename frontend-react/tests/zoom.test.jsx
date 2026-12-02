import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { chartState } from './helpers/chartMock.jsx';
import { buildChartOptions, niceTimeTicks } from '../src/lib/chartSetup.js';

const TOPIC = 'rack01/telemetry';
const USER = { token: 't', role: 'user' };

function setup(routes = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch(routes);
  return renderApp({ storage: USER });
}

function live(t, h) {
  act(() => {
    mqttMock.clients[0].emit(
      'message',
      TOPIC,
      Buffer.from(JSON.stringify({ temperature: t, humidity: h, water_leak: false }))
    );
  });
}

const xs = () => Array.from(chartState.props.data.labels);
const temps = () => Array.from(chartState.props.data.datasets[0].data);

// Giá trị trục x của điểm i như Chart.js thấy: trục category dùng chỉ số, trục linear dùng chính giá trị.
// Plugin zoom lưu cửa sổ phóng to bằng scale.min/max theo đơn vị này.
function axisValue(i) {
  return chartState.props.options.scales.x?.type === 'linear' ? xs()[i] : i;
}
function visibleTemps(min, max) {
  return xs()
    .map((_, i) => [axisValue(i), temps()[i]])
    .filter(([x]) => x >= min && x <= max)
    .map(([, t]) => t);
}

describe('zoom root cause: realtime window must not slide', () => {
  it('x axis is a linear time axis (zoom window is stored in milliseconds, not indexes)', () => {
    const opts = buildChartOptions('light');
    expect(opts.scales.x.type).toBe('linear');
  });

  it('a zoom window keeps showing the same readings after new realtime points arrive', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T03:00:00Z'));
    setup();
    for (let i = 0; i < 20; i += 1) {
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 30, 3, 0, i * 5)));
      live(20 + i, 50);
    }
    // Người dùng phóng to vào điểm thứ 6..10 (theo giá trị trục x của chúng).
    const [min, max] = [axisValue(5), axisValue(9)];
    const before = visibleTemps(min, max);
    expect(before).toEqual([25, 26, 27, 28, 29]);
    for (let i = 20; i < 23; i += 1) {
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 30, 3, 0, i * 5)));
      live(20 + i, 50);
    }
    expect(visibleTemps(min, max)).toEqual(before);
  });

  it('x values are reading times in ms; ticks and tooltip show Vietnam time', async () => {
    setup({
      'GET /api/history?range=1h': {
        status: 200,
        body: [{ temperature: 25, humidity: 50, water_leak: false, timestamp: '2026-11-17T00:00:00Z' }],
      },
    });
    await act(async () => {
      fireEvent.click(document.querySelector('button[data-range="1h"]'));
    });
    await waitFor(() => expect(xs()).toHaveLength(1));
    expect(xs()[0]).toBe(Date.parse('2026-11-17T00:00:00Z'));
    const { options } = chartState.props;
    expect(options.scales.x.ticks.callback(xs()[0])).toContain('07:00');
    const title = options.plugins.tooltip.callbacks.title([{ parsed: { x: xs()[0] } }]);
    expect(title).toContain('07:00');
  });
});

describe('zoom limits and reset button', () => {
  it('pan/zoom stay inside the data and cannot zoom below 10 seconds', () => {
    const { limits, pan, zoom } = buildChartOptions('light').plugins.zoom;
    expect(limits.x).toEqual({ min: 'original', max: 'original', minRange: 10000 });
    expect(pan.enabled).toBe(true);
    expect(zoom.wheel.enabled).toBe(true);
    expect(zoom.pinch.enabled).toBe(true);
  });

  it('"Đặt lại zoom" is disabled until the user zooms or pans, then resets', () => {
    setup();
    const btn = screen.getByRole('button', { name: /Đặt lại zoom/ });
    expect(btn).toBeDisabled();
    act(() => chartState.props.options.plugins.zoom.zoom.onZoomComplete({ chart: {} }));
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(chartState.resetZoom).toHaveBeenCalledTimes(1);
    expect(btn).toBeDisabled();
    act(() => chartState.props.options.plugins.zoom.pan.onPanComplete({ chart: {} }));
    expect(btn).toBeEnabled();
  });

  it('double-click also turns the reset button off', () => {
    setup();
    act(() => chartState.props.options.plugins.zoom.zoom.onZoomComplete({ chart: {} }));
    fireEvent.doubleClick(document.querySelector('.chart-box'));
    expect(screen.getByRole('button', { name: /Đặt lại zoom/ })).toBeDisabled();
  });
});

describe('time ticks', () => {
  it('ticks fall on round steps, at most 7, inside the range', () => {
    const min = Date.parse('2026-11-30T00:03:17Z');
    const max = Date.parse('2026-11-30T01:01:00Z'); // ~58 phút -> bước 10 phút
    const ticks = niceTimeTicks(min, max, 7);
    expect(ticks.length).toBeLessThanOrEqual(7);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    for (const t of ticks) {
      expect(t).toBeGreaterThanOrEqual(min);
      expect(t).toBeLessThanOrEqual(max);
      expect(t % 600000).toBe(0);
    }
  });

  it('day steps align to Vietnam midnight', () => {
    const min = Date.parse('2026-11-23T00:00:00Z');
    const max = Date.parse('2026-11-30T00:00:00Z');
    const ticks = niceTimeTicks(min, max, 8);
    expect(ticks.length).toBeGreaterThan(0);
    for (const t of ticks) expect((t + 7 * 3600000) % 86400000).toBe(0);
  });

  it('chart options use the nice ticks', () => {
    const scale = { min: Date.parse('2026-11-30T00:00:00Z'), max: Date.parse('2026-11-30T00:01:00Z'), ticks: [] };
    buildChartOptions('dark').scales.x.afterBuildTicks(scale);
    expect(scale.ticks.map((t) => t.value)).toContain(Date.parse('2026-11-30T00:00:30Z'));
  });
});
