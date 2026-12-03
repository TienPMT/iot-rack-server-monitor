import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { newCritical, newWarnings, beep, showNotification } from '../src/lib/notify.js';

const TOPIC = 'rack01/telemetry';
const RULES = {
  fan_temp_threshold: 30,
  critical_temp_threshold: 40,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: true,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'auto',
};
const byId = (id) => document.getElementById(id);

function stubNotification(permission = 'granted') {
  const Ctor = vi.fn();
  Ctor.permission = permission;
  Ctor.requestPermission = vi.fn(async () => 'granted');
  window.Notification = Ctor;
  return Ctor;
}

function stubAudio() {
  const osc = { connect: vi.fn(), start: vi.fn(), stop: vi.fn(), frequency: { value: 0 }, type: '' };
  const made = { count: 0 };
  class FakeAudioContext {
    constructor() {
      made.count += 1;
      this.destination = {};
      this.currentTime = 0;
      this.state = 'running';
      this.resume = vi.fn();
    }
    createOscillator() {
      return osc;
    }
    createGain() {
      return { connect: vi.fn(), gain: { value: 1 } };
    }
  }
  window.AudioContext = FakeAudioContext;
  return { osc, made };
}

function setup({ routes = {} } = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  const calls = installFetch({ 'GET /api/rules': { status: 200, body: RULES }, ...routes });
  const utils = renderApp({ storage: { token: 't', role: 'user' } });
  return { calls, ...utils };
}

function live(payload) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify(payload)));
  });
}
const leak = () => live({ temperature: 25, humidity: 50, water_leak: true });
const normal = () => live({ temperature: 25, humidity: 50, water_leak: false });

function stubServiceWorker(getRegistration) {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration },
  });
}

afterEach(() => {
  delete navigator.serviceWorker;
  delete window.Notification;
  delete window.AudioContext;
  delete window.webkitAudioContext;
});

describe('newCritical', () => {
  const leakAlert = { level: 'critical', key: 'leak', text: 'Phát hiện rò nước trong tủ rack' };
  const warnAlert = { level: 'warn', key: 'hum', text: 'Độ ẩm cao' };

  it('returns critical alerts whose key was not already critical', () => {
    expect(newCritical([], [leakAlert])).toEqual([leakAlert]);
    expect(newCritical(['leak'], [leakAlert])).toEqual([]);
  });

  it('never returns warnings', () => {
    expect(newCritical([], [warnAlert])).toEqual([]);
    expect(newCritical([], [warnAlert, leakAlert])).toEqual([leakAlert]);
  });
});

describe('newWarnings', () => {
  const warn = { level: 'warn', key: 'hum', text: 'Độ ẩm cao' };
  const crit = { level: 'critical', key: 'leak', text: 'Rò nước' };
  const critTemp = { level: 'critical', key: 'temp', text: 'Nhiệt độ nguy hiểm' };
  const warnTemp = { level: 'warn', key: 'temp', text: 'Nhiệt độ cao' };

  it('returns warn alerts whose key was not present at any level', () => {
    expect(newWarnings([], [warn])).toEqual([warn]);
    expect(newWarnings(['hum'], [warn])).toEqual([]);
  });

  it('never returns critical alerts', () => {
    expect(newWarnings([], [crit, warn])).toEqual([warn]);
  });

  it('critical dropping to warn on the same key is not new', () => {
    expect(newWarnings(['temp'], [warnTemp])).toEqual([]);
    expect(newWarnings([], [critTemp])).toEqual([]);
  });
});

describe('showNotification', () => {
  const alerts = [{ level: 'critical', key: 'leak', text: 'Phát hiện rò nước trong tủ rack' }];

  it('uses the service worker registration when available, never new Notification', async () => {
    const N = stubNotification('granted');
    const reg = { showNotification: vi.fn() };
    stubServiceWorker(vi.fn(async () => reg));
    await expect(showNotification(alerts)).resolves.toBe(true);
    expect(reg.showNotification).toHaveBeenCalledTimes(1);
    expect(reg.showNotification.mock.calls[0][0]).toBe('Cảnh báo nguy hiểm - Tủ Rack Server');
    expect(reg.showNotification.mock.calls[0][1]).toMatchObject({ tag: 'rack-alert', icon: './icons/icon-192.png' });
    expect(reg.showNotification.mock.calls[0][1].body).toContain('Phát hiện rò nước trong tủ rack');
    expect(N).not.toHaveBeenCalled();
  });

  it('falls back to new Notification when there is no registration', async () => {
    const N = stubNotification('granted');
    stubServiceWorker(vi.fn(async () => undefined));
    await expect(showNotification(alerts)).resolves.toBe(true);
    expect(N).toHaveBeenCalledTimes(1);
  });

  it('calls new Notification synchronously without a service worker API', () => {
    const N = stubNotification('granted');
    const result = showNotification(alerts);
    expect(N).toHaveBeenCalledTimes(1);
    return expect(result).resolves.toBe(true);
  });

  it('does nothing without permission', async () => {
    const N = stubNotification('default');
    const reg = { showNotification: vi.fn() };
    const getRegistration = vi.fn(async () => reg);
    stubServiceWorker(getRegistration);
    await expect(showNotification(alerts)).resolves.toBe(false);
    expect(N).not.toHaveBeenCalled();
    expect(getRegistration).not.toHaveBeenCalled();
    expect(reg.showNotification).not.toHaveBeenCalled();
  });

  it('warns instead of swallowing a constructor error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const N = stubNotification('granted');
    N.mockImplementation(() => {
      throw new Error('Illegal constructor');
    });
    await expect(showNotification(alerts)).resolves.toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('[notify]');
  });

  it('warns when the registration lookup rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubNotification('granted');
    stubServiceWorker(vi.fn(async () => {
      throw new Error('boom');
    }));
    await expect(showNotification(alerts)).resolves.toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('[notify]');
  });
});

describe('Dashboard notifies once per transition into critical', () => {
  it('three leak packets: one Notification and one beep', () => {
    const N = stubNotification('granted');
    const { osc } = stubAudio();
    setup();
    leak();
    leak();
    leak();
    expect(N).toHaveBeenCalledTimes(1);
    expect(N.mock.calls[0][1]).toMatchObject({ tag: 'rack-alert', icon: './icons/icon-192.png' });
    expect(N.mock.calls[0][1].body).toContain('Phát hiện rò nước trong tủ rack');
    expect(osc.start).toHaveBeenCalledTimes(1);
    expect(osc.frequency.value).toBe(880);
  });

  it('normal packet in between re-arms: leak, normal, leak gives two', () => {
    const N = stubNotification('granted');
    const { osc } = stubAudio();
    setup();
    leak();
    normal();
    expect(N).toHaveBeenCalledTimes(1);
    leak();
    expect(N).toHaveBeenCalledTimes(2);
    expect(osc.start).toHaveBeenCalledTimes(2);
  });

  const WARN_TITLE = 'Cảnh báo - Tủ Rack Server';
  const warnReading = (temperature = 31) => live({ temperature, humidity: 85, water_leak: false });

  it('new warning notifies once with the warning title and no beep', async () => {
    const N = stubNotification('granted');
    const { osc } = stubAudio();
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    warnReading();
    expect(byId('alertBanner')).toHaveClass('alert-warning');
    expect(N).toHaveBeenCalledTimes(1);
    expect(N.mock.calls[0][0]).toBe(WARN_TITLE);
    expect(N.mock.calls[0][1]).toMatchObject({ tag: 'rack-warning', icon: './icons/icon-192.png' });
    expect(osc.start).not.toHaveBeenCalled();
  });

  it('a warning that persists across packets is not announced again', async () => {
    const N = stubNotification('granted');
    const { osc } = stubAudio();
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    warnReading(31);
    warnReading(32);
    warnReading(33);
    expect(N).toHaveBeenCalledTimes(1);
    expect(osc.start).not.toHaveBeenCalled();
  });

  it('warning rising to critical beeps once; dropping back to warning is silent', async () => {
    const N = stubNotification('granted');
    const { osc } = stubAudio();
    setup();
    await waitFor(() => expect(byId('tempThresholds')).toBeInTheDocument());
    warnReading(31);
    expect(N).toHaveBeenCalledTimes(1);
    warnReading(45);
    expect(N).toHaveBeenCalledTimes(2);
    expect(N.mock.calls[1][0]).toBe('Cảnh báo nguy hiểm - Tủ Rack Server');
    expect(osc.start).toHaveBeenCalledTimes(1);
    warnReading(31);
    expect(N).toHaveBeenCalledTimes(2);
    expect(osc.start).toHaveBeenCalledTimes(1);
  });

  it('critical beeps even when notification permission is not granted', () => {
    const N = stubNotification('default');
    const { osc } = stubAudio();
    setup();
    leak();
    expect(N).not.toHaveBeenCalled();
    expect(osc.start).toHaveBeenCalledTimes(1);
  });

  it('no permission: no Notification, nothing thrown', () => {
    const N = stubNotification('default');
    stubAudio();
    setup();
    leak();
    expect(N).not.toHaveBeenCalled();
    expect(byId('alertBanner')).toHaveClass('alert-danger');
  });

  it('device going offline notifies once even without any reading', async () => {
    vi.useFakeTimers();
    let status = 'online';
    const N = stubNotification('granted');
    stubAudio();
    setup({
      routes: { 'GET /api/device/status': () => ({ status: 200, body: { status, since: null, events: [] } }) },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(N).not.toHaveBeenCalled();
    status = 'offline';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(N).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(N).toHaveBeenCalledTimes(1);
  });

  it('no AudioContext does not throw', () => {
    const N = stubNotification('granted');
    setup();
    expect(() => leak()).not.toThrow();
    expect(N).toHaveBeenCalledTimes(1);
    expect(() => beep()).not.toThrow();
  });
});

describe('offline status banner', () => {
  it('offline status shows red banner', async () => {
    setup({
      routes: { 'GET /api/device/status': { status: 200, body: { status: 'offline', since: null, events: [] } } },
    });
    await waitFor(() => expect(byId('alertBanner')).not.toBeNull());
    expect(byId('alertBanner')).toHaveClass('alert-danger');
    expect(byId('alertBanner')).toHaveTextContent('Thiết bị mất kết nối');
  });

  it('stale telemetry shows red banner', async () => {
    setup({
      routes: {
        'GET /api/device/status': {
          status: 200,
          body: { status: 'online', telemetry_stale: true, last_telemetry_at: '2026-11-30T03:00:00Z', events: [] },
        },
      },
    });
    await waitFor(() => expect(byId('alertBanner')).not.toBeNull());
    expect(byId('alertBanner')).toHaveClass('alert-danger');
    expect(byId('alertBanner')).toHaveTextContent('Mất dữ liệu từ thiết bị');
  });

  it('sensor error packet shows red banner', () => {
    setup();
    live({ water_leak: false, sensor_error: 'dht22' });
    expect(byId('alertBanner')).toHaveClass('alert-danger');
    expect(byId('alertBanner')).toHaveTextContent('Lỗi cảm biến nhiệt độ/độ ẩm');
  });
});

describe('NotifyToggle', () => {
  it('default permission: asks only on click, exactly once', async () => {
    const N = stubNotification('default');
    const { made } = stubAudio();
    setup();
    const btn = screen.getByRole('button', { name: 'Bật thông báo' });
    expect(N.requestPermission).not.toHaveBeenCalled();
    expect(btn).toHaveClass('btn-ghost');
    expect(btn.closest('header.app-header')).not.toBeNull();
    fireEvent.click(btn);
    expect(N.requestPermission).toHaveBeenCalledTimes(1);
    expect(made.count).toBe(1); // unlockAudio chạy trong lần bấm
    N.permission = 'granted';
    await waitFor(() => expect(byId('notifyToggle')).toHaveTextContent('Đã bật thông báo'));
    expect(byId('notifyToggle')).toBeDisabled();
  });

  it('granted: shows Đã bật thông báo, disabled', () => {
    stubNotification('granted');
    setup();
    const btn = byId('notifyToggle');
    expect(btn).toHaveTextContent('Đã bật thông báo');
    expect(btn).toBeDisabled();
  });

  it('denied: shows Thông báo bị chặn', () => {
    const N = stubNotification('denied');
    setup();
    expect(byId('notifyToggle')).toHaveTextContent('Thông báo bị chặn');
    expect(N.requestPermission).not.toHaveBeenCalled();
  });

  it('no Notification API: renders nothing, does not throw', () => {
    expect(() => setup()).not.toThrow();
    expect(byId('notifyToggle')).toBeNull();
    expect(byId('logoutBtn')).not.toBeNull();
  });
});
