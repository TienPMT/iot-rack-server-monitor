import { describe, it, expect, vi } from 'vitest';
import { waitFor, act } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';

const TOPIC = 'rack01/telemetry';
const CONFIG = {
  mqttUrl: 'wss://example.test/mqtt',
  mqttUsername: 'u',
  mqttPassword: 'p',
  telemetryTopic: TOPIC,
};
const STALE_NOTE = 'Số liệu hiển thị là lần đo cuối, chưa có cập nhật mới';
const READING = { temperature: 30, humidity: 50, water_leak: false };

const byId = (id) => document.getElementById(id);
const client = () => mqttMock.clients[0];

function setup({ routes = {}, storage = { token: 't', role: 'user' }, config = CONFIG } = {}) {
  if (config) window.RACK_CONFIG = { ...config };
  const calls = installFetch(routes);
  const utils = renderApp({ storage });
  return { calls, ...utils };
}

function emit(ev, ...args) {
  act(() => {
    client().emit(ev, ...args);
  });
}

function message(payload, topic = TOPIC) {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  emit('message', topic, Buffer.from(text));
}

describe('mqtt connection', () => {
  it('connects with RACK_CONFIG values', () => {
    setup();
    expect(mqttMock.connect).toHaveBeenCalledTimes(1);
    const [url, opts] = mqttMock.connect.mock.calls[0];
    expect(url).toBe('wss://example.test/mqtt');
    expect(opts).toMatchObject({ username: 'u', password: 'p', clean: true });
    expect(opts.clientId).toMatch(/^web_dashboard_/);
    expect(byId('mqttStatus')).toHaveTextContent('Đang kết nối MQTT...');
    emit('connect');
    expect(client().subscribe).toHaveBeenCalledWith('rack01/telemetry');
    expect(byId('mqttStatus')).toHaveTextContent('Đã kết nối MQTT');
  });

  it('uses the default topic when telemetryTopic is not configured', () => {
    setup({ config: { mqttUrl: 'wss://example.test/mqtt' } });
    emit('connect');
    expect(client().subscribe).toHaveBeenCalledWith('rack01/telemetry');
  });

  it('missing config shows error and does not connect', () => {
    setup({ config: null });
    expect(mqttMock.connect).not.toHaveBeenCalled();
    expect(byId('mqttStatus')).toHaveTextContent('Thiếu cấu hình MQTT (Frontend/config.js)');
  });

  it('mqttStatus reflects reconnect/offline/close/error', () => {
    setup();
    emit('connect');
    emit('reconnect');
    expect(byId('mqttStatus')).toHaveTextContent('Đang kết nối lại MQTT...');
    emit('offline');
    expect(byId('mqttStatus')).toHaveTextContent('Mất kết nối MQTT');
    emit('connect');
    expect(byId('mqttStatus')).toHaveTextContent('Đã kết nối MQTT');
    emit('close');
    expect(byId('mqttStatus')).toHaveTextContent('Mất kết nối MQTT');
    emit('error', new Error('boom secret detail'));
    expect(byId('mqttStatus')).toHaveTextContent('Lỗi kết nối MQTT');
    expect(byId('mqttStatus')).not.toHaveTextContent('secret');
  });

  it('mqtt.connect throwing shows Không khởi tạo được MQTT and badge still fetched', async () => {
    mqttMock.connect.mockImplementation(() => {
      throw new Error('boom');
    });
    const { calls } = setup({
      routes: { 'GET /api/device/status': { status: 200, body: { status: 'online', since: null, events: [] } } },
    });
    expect(byId('mqttStatus')).toHaveTextContent('Không khởi tạo được MQTT');
    await waitFor(() => expect(byId('deviceBadge')).toHaveTextContent('Thiết bị trực tuyến'));
    expect(calls.some((c) => c.url === '/api/device/status')).toBe(true);
  });

  it('no token does not connect MQTT', () => {
    setup({ storage: {} });
    expect(mqttMock.connect).not.toHaveBeenCalled();
  });

  it('client.end called on unmount', () => {
    const { unmount } = setup();
    const c = client();
    expect(c.end).not.toHaveBeenCalled();
    unmount();
    expect(c.end).toHaveBeenCalled();
  });
});

describe('metric cards', () => {
  it('cards show -- placeholders', () => {
    setup();
    expect(byId('currentTemp')).toHaveTextContent('-- °C');
    expect(byId('currentHum')).toHaveTextContent('-- %');
    expect(byId('currentWater')).toHaveTextContent('--');
    expect(byId('currentWater')).toHaveClass('text-muted');
  });

  it('telemetry updates cards with one decimal', () => {
    setup();
    message({ temperature: 30.04, humidity: 48.79999924, water_leak: false });
    expect(byId('currentTemp')).toHaveTextContent('30.0 °C');
    expect(byId('currentHum')).toHaveTextContent('48.8 %');
    expect(byId('currentWater')).toHaveTextContent('An toàn');
    expect(byId('currentWater')).toHaveClass('text-success');
  });

  it('water leak true shows CẢNH BÁO RÒ NƯỚC with alert-text', () => {
    setup();
    message({ temperature: 30, humidity: 50, water_leak: true });
    expect(byId('currentWater')).toHaveTextContent('CẢNH BÁO RÒ NƯỚC');
    expect(byId('currentWater')).toHaveClass('alert-text');
    expect(byId('currentWater')).not.toHaveClass('text-success');
  });

  it('ignores invalid payloads and other topics', () => {
    setup();
    message(READING);
    message('not json');
    message({ temperature: 'x', humidity: 50, water_leak: false });
    message({ temperature: 99, humidity: 99, water_leak: true }, 'other/topic');
    expect(byId('currentTemp')).toHaveTextContent('30.0 °C');
    expect(byId('currentHum')).toHaveTextContent('50.0 %');
    expect(byId('currentWater')).toHaveTextContent('An toàn');
  });

  it('sensor-error packet shows Lỗi cảm biến on temp and hum, no level classes, leak updated', () => {
    setup();
    message(READING);
    message({ water_leak: true, sensor_error: 'dht22' });
    for (const id of ['currentTemp', 'currentHum']) {
      expect(byId(id)).toHaveTextContent('Lỗi cảm biến');
      expect(byId(id)).not.toHaveClass('text-warning');
      expect(byId(id)).not.toHaveClass('text-danger');
    }
    expect(byId('currentWater')).toHaveTextContent('CẢNH BÁO RÒ NƯỚC');
    message({ temperature: 31, humidity: 40, water_leak: false });
    expect(byId('currentTemp')).toHaveTextContent('31.0 °C');
  });
});

describe('stale note', () => {
  it('stale note appears on offline/close only after a reading, hides on next telemetry', () => {
    for (const evt of ['offline', 'close']) {
      const { unmount } = setup();
      const note = byId('staleNote');
      expect(note).toHaveTextContent(STALE_NOTE);
      expect(note).toHaveClass('d-none');
      message(READING);
      expect(note).toHaveClass('d-none');
      emit(evt);
      expect(note).not.toHaveClass('d-none');
      message(READING);
      expect(note).toHaveClass('d-none');
      unmount();
      mqttMock.reset();
    }
  });

  it('stale note appears when device badge becomes offline', async () => {
    vi.useFakeTimers();
    let status = 'online';
    setup({
      routes: {
        'GET /api/device/status': () => ({ status: 200, body: { status, since: null, events: [] } }),
      },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const note = byId('staleNote');
    message(READING);
    expect(note).toHaveClass('d-none');
    status = 'offline';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(byId('deviceBadge')).toHaveTextContent('Thiết bị mất kết nối');
    expect(note).not.toHaveClass('d-none');
    message(READING);
    expect(note).toHaveClass('d-none');
  });

  it('stale note stays hidden when no reading has ever been shown', () => {
    setup();
    emit('offline');
    expect(byId('staleNote')).toHaveClass('d-none');
  });
});
