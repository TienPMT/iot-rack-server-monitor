import { describe, it, expect, vi } from 'vitest';
import { waitFor, act, fireEvent } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { chartState } from './helpers/chartMock.jsx';
import { gapThresholdMs, rowsToSeries, appendPoint, EMPTY_SERIES } from '../src/lib/history.js';
import { buildChartOptions, thresholdLinesPlugin, niceTimeTicks, timeFormatter } from '../src/lib/chartSetup.js';
import { historyToCsv } from '../src/lib/csv.js';

const TOPIC = 'rack01/telemetry';
const USER = { token: 't', role: 'user' };
const RULES = {
  fan_temp_threshold: 45,
  critical_temp_threshold: 50,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: true,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'auto',
};

function gapRows() {
  return [
    { temperature: 25, humidity: 50, water_leak: false, timestamp: '2026-11-17T00:00:00Z' },
    { temperature: null, humidity: null, water_leak: false, timestamp: '2026-11-17T00:30:00Z' },
    { temperature: 26, humidity: 51, water_leak: false, timestamp: '2026-11-17T01:00:00Z' },
  ];
}

function setup(routes = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch({ 'GET /api/rules': { status: 200, body: RULES }, ...routes });
  return renderApp({ storage: USER });
}

function emit(payload) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify(payload)));
  });
}

describe('gapThresholdMs', () => {
  it.each([
    ['realtime', 15000],
    ['1h', 21645],
    ['24h', 519441],
    ['7d', 3636075],
  ])('%s -> %i', (range, ms) => {
    expect(gapThresholdMs(range)).toBe(ms);
  });
});

describe('series keep real gaps', () => {
  it('rowsToSeries keeps null rows as null', () => {
    const s = rowsToSeries('1h', gapRows());
    expect(s.labels).toHaveLength(3);
    expect(s.temps[1]).toBeNull();
    expect(s.hums[1]).toBeNull();
    expect(s.temps[0]).toBe(25);
  });

  it('rows with a broken timestamp are still dropped', () => {
    const rows = [...gapRows(), { temperature: 1, humidity: 1, timestamp: 'nope' }, null];
    expect(rowsToSeries('1h', rows).labels).toHaveLength(3);
  });

  it('appendPoint uses null for a sensor_error reading', () => {
    const s = appendPoint(EMPTY_SERIES, { sensor_error: 'dht22', temperature: undefined, humidity: undefined }, new Date(1000));
    expect(s.labels).toEqual([1000]);
    expect(s.temps).toEqual([null]);
    expect(s.hums).toEqual([null]);
  });
});

describe('buildChartOptions: spanGaps and threshold lines', () => {
  it('spanGaps equals the gap threshold of the range', () => {
    expect(buildChartOptions('light', { range: '7d' }).spanGaps).toBe(3636075);
    expect(buildChartOptions('light').spanGaps).toBe(15000);
  });

  it('threshold lines come from rules with the --app-warn/--app-crit colours of the theme', () => {
    const o = buildChartOptions('light', { range: '1h', thresholds: { fan: 45, critical: 50 } });
    const lines = o.plugins.thresholdLines.lines;
    expect(lines.map((l) => l.value)).toEqual([45, 50]);
    expect(lines.map((l) => l.label)).toEqual(['Quạt 45 °C', 'Nguy hiểm 50 °C']);
    expect(lines[0].color).toBe('#b45309'); // --app-warn (sáng)
    expect(lines[1].color).toBe('#dc2626'); // --app-crit (sáng)
    const dark = buildChartOptions('dark', { range: '1h', thresholds: { fan: 45, critical: 50 } });
    expect(dark.plugins.thresholdLines.lines.map((l) => l.color)).toEqual(['#ff9830', '#f2495c']);
    expect(o.scales.y.suggestedMax).toBeGreaterThanOrEqual(55);
  });

  it('no thresholds -> no lines', () => {
    expect(buildChartOptions('light', { range: '1h' }).plugins.thresholdLines.lines).toEqual([]);
    expect(buildChartOptions('light', { range: '1h', thresholds: {} }).plugins.thresholdLines.lines).toEqual([]);
  });
});

describe('realtime x axis', () => {
  const T = Date.UTC(2026, 11, 1, 16, 11, 0);
  // Giống Chart.js thật: dữ liệu [dMin, dMax] qua getMinMax; scale.min/max là khoảng SAU khi đệm.
  // Một điểm (min === max) bị đệm ±5% giá trị, tức hàng chục tỉ ms với mốc thời gian: đây là lỗi 00:00:00 lặp lại.
  const scaleOf = (dMin, dMax, min, max, opts = {}) => ({ min, max, options: opts, getMinMax: () => ({ min: dMin, max: dMax }) });

  it('one realtime point: window is the 60 s ending at the point, even though Chart.js padded +-5%', () => {
    const o = buildChartOptions('light', { range: 'realtime' });
    const s = scaleOf(T, T, T * 0.95, T * 1.05);
    o.scales.x.afterDataLimits(s);
    expect(s.max).toBe(T);
    expect(s.max - s.min).toBe(60000);
    const labels = niceTimeTicks(s.min, s.max).map((t) => timeFormatter('realtime')(t));
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.length).toBeGreaterThan(3);
    expect(labels).not.toContain('00:00:00');
  });

  it('a few points inside 60 s are widened backwards from the last point', () => {
    const o = buildChartOptions('light', { range: 'realtime' });
    const s = scaleOf(T, T + 10000, T, T + 10000);
    o.scales.x.afterDataLimits(s);
    expect([s.min, s.max]).toEqual([T + 10000 - 60000, T + 10000]);
  });

  it('no points yet: the window ends now, not at epoch 0', () => {
    const o = buildChartOptions('light', { range: 'realtime' });
    const s = scaleOf(Infinity, -Infinity, 0, 1);
    const before = Date.now();
    o.scales.x.afterDataLimits(s);
    expect(s.max).toBeGreaterThanOrEqual(before);
    expect(s.max - s.min).toBe(60000);
  });

  it('keeps the natural range once the span is 60 s or more', () => {
    const o = buildChartOptions('light', { range: 'realtime' });
    const s = scaleOf(T, T + 61000, T, T + 61000);
    o.scales.x.afterDataLimits(s);
    expect([s.min, s.max]).toEqual([T, T + 61000]);
  });

  it('leaves history ranges and user zoom windows alone', () => {
    const h = buildChartOptions('light', { range: '1h' });
    const s1 = scaleOf(T, T, T * 0.95, T * 1.05);
    h.scales.x.afterDataLimits(s1);
    expect(s1.min).toBe(T * 0.95);
    const r = buildChartOptions('light', { range: 'realtime' });
    const s2 = scaleOf(T, T + 20000, T + 5000, T + 15000, { min: T + 5000, max: T + 15000 }); // plugin zoom ghi min/max vào options
    r.scales.x.afterDataLimits(s2);
    expect([s2.min, s2.max]).toEqual([T + 5000, T + 15000]);
  });
});

describe('thresholdLinesPlugin', () => {
  function fakeChart() {
    const ctx = Object.fromEntries(
      ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'setLineDash', 'fillText'].map((n) => [n, vi.fn()])
    );
    return {
      ctx,
      chartArea: { top: 0, bottom: 200, left: 0, right: 300 },
      scales: { y: { getPixelForValue: (v) => 200 - v * 2 } },
    };
  }

  it('is registered under the id thresholdLines', () => {
    expect(thresholdLinesPlugin.id).toBe('thresholdLines');
  });

  it('draws 1px dashed lines with an Inter 11px label', () => {
    const chart = fakeChart();
    thresholdLinesPlugin.afterDatasetsDraw(chart, {}, { lines: [{ value: 45, label: 'a', color: '#000' }, { value: 50, label: 'b', color: '#000' }] });
    expect(chart.ctx.setLineDash).toHaveBeenCalledWith([6, 4]);
    expect(chart.ctx.moveTo).toHaveBeenCalledTimes(2);
    expect(chart.ctx.lineTo).toHaveBeenCalledTimes(2);
    expect(chart.ctx.fillText).toHaveBeenCalledTimes(2);
    expect(chart.ctx.lineWidth).toBe(1);
    expect(chart.ctx.font).toBe("500 11px 'Inter', system-ui, sans-serif");
  });

  it('skips values outside the chart area', () => {
    const chart = fakeChart();
    thresholdLinesPlugin.afterDatasetsDraw(chart, {}, { lines: [{ value: 45 }, { value: 150 }, { value: -5 }] });
    expect(chart.ctx.moveTo).toHaveBeenCalledTimes(1);
  });

  it('does nothing without lines', () => {
    const chart = fakeChart();
    expect(() => thresholdLinesPlugin.afterDatasetsDraw(chart, {}, undefined)).not.toThrow();
    expect(chart.ctx.moveTo).not.toHaveBeenCalled();
  });
});

describe('HistoryPanel integration', () => {
  it('24h draws a null gap and sets spanGaps', async () => {
    setup({ 'GET /api/history?range=24h': { status: 200, body: gapRows() } });
    await act(async () => {
      fireEvent.click(document.querySelector('button[data-range="24h"]'));
    });
    await waitFor(() => expect(chartState.props.data.labels).toHaveLength(3));
    expect(chartState.props.data.datasets[0].data[1]).toBeNull();
    expect(chartState.props.options.spanGaps).toBe(519441);
    expect(document.getElementById('historyMsg').textContent).toBe('');
  });

  it('chart thresholds come from /api/rules', async () => {
    setup();
    await waitFor(() =>
      expect(chartState.props.options.plugins.thresholdLines.lines.map((l) => l.value)).toEqual([45, 50])
    );
  });

  it('options identity is stable across readings (zoom is not reset)', async () => {
    setup();
    await waitFor(() => expect(chartState.props.options.plugins.thresholdLines.lines).toHaveLength(2));
    emit({ temperature: 30, humidity: 50, water_leak: false });
    const first = chartState.props.options;
    emit({ temperature: 31, humidity: 51, water_leak: false });
    expect(chartState.props.options).toBe(first);
    expect(chartState.props.data.labels).toHaveLength(2);
  });

  it('realtime sensor_error adds a null point', () => {
    setup();
    emit({ temperature: 30, humidity: 50, water_leak: false });
    emit({ sensor_error: 'dht22', water_leak: false });
    expect(Array.from(chartState.props.data.datasets[0].data)).toEqual([30, null]);
  });

  it('a history with only null values shows the empty message', async () => {
    const allNull = gapRows().map((r) => ({ ...r, temperature: null, humidity: null }));
    setup({ 'GET /api/history?range=1h': { status: 200, body: allNull } });
    await act(async () => {
      fireEvent.click(document.querySelector('button[data-range="1h"]'));
    });
    await waitFor(() => expect(document.getElementById('historyMsg').textContent).toBe('Chưa có dữ liệu trong khoảng này'));
    expect(chartState.props.data.labels).toHaveLength(0);
  });
});

describe('csv', () => {
  it('csv keeps null rows as empty cells', () => {
    const line = historyToCsv(gapRows()).slice(1).split('\r\n')[2];
    expect(line.split(',').slice(-3)).toEqual(['', '', 'false']);
  });
});
