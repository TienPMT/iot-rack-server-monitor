import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { waitFor, act, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { validateRuleForm } from '../src/lib/rules.js';

const TOPIC = 'rack01/telemetry';
const CONFIG = {
  mqttUrl: 'wss://example.test/mqtt',
  mqttUsername: 'u',
  mqttPassword: 'p',
  telemetryTopic: TOPIC,
};
const LOAD_FAIL_MSG = 'Không tải được cấu hình, tải lại trang để thử lại';
const RULES = {
  fan_temp_threshold: 30,
  critical_temp_threshold: 40,
  humidity_alert_threshold: 70,
  mode: 'auto',
};
const FULL_RULES = {
  _id: 'abc',
  singleton: 'main',
  __v: 0,
  fan_temp_threshold: 40,
  critical_temp_threshold: 55,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: false,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'manual',
};
const ALLOWED = [
  'fan_temp_threshold',
  'critical_temp_threshold',
  'humidity_alert_threshold',
  'fan_rule_enabled',
  'leak_alarm_enabled',
  'humidity_alarm_enabled',
  'critical_power_enabled',
  'mode',
];

const byId = (id) => document.getElementById(id);
const USER = { token: 't', role: 'user' };
const ADMIN = { token: 't', role: 'admin' };

function setup({ routes = {}, storage = USER, hash = '#/' } = {}) {
  window.RACK_CONFIG = { ...CONFIG };
  const calls = installFetch(routes);
  const utils = renderApp({ storage, hash });
  return { calls, ...utils };
}

function reading(temperature, humidity) {
  act(() => {
    mqttMock.clients[0].emit(
      'message',
      TOPIC,
      Buffer.from(JSON.stringify({ temperature, humidity, water_leak: false }))
    );
  });
}

function deferred(status, body) {
  let release;
  const promise = new Promise((resolve) => {
    release = () => resolve({ status, body });
  });
  return { promise, release };
}

const putCalls = (calls) => calls.filter((c) => c.method === 'PUT');
const rulesGet = (status, body) => ({ 'GET /api/rules': { status, body } });

async function adminReady(putRoute) {
  const routes = { ...rulesGet(200, FULL_RULES) };
  if (putRoute) routes['PUT /api/rules'] = putRoute;
  const utils = setup({ routes, storage: ADMIN, hash: '#/control' });
  await waitFor(() => expect(byId('saveRules')).toBeEnabled());
  return utils;
}

describe('threshold colours', () => {
  it('card colour follows rules after telemetry', async () => {
    setup({ routes: rulesGet(200, RULES) });
    await waitFor(() => expect(byId('modeBadge')).toHaveTextContent('Chế độ: Tự động'));
    reading(35, 50);
    expect(byId('currentTemp')).toHaveClass('text-warning');
    expect(byId('currentTemp')).not.toHaveClass('text-danger');
    reading(41, 71);
    expect(byId('currentTemp')).toHaveClass('text-danger');
    expect(byId('currentTemp')).not.toHaveClass('text-warning');
    expect(byId('currentHum')).toHaveClass('text-danger');
    reading(30, 50);
    expect(byId('currentTemp')).not.toHaveClass('text-warning');
    expect(byId('currentTemp')).not.toHaveClass('text-danger');
    expect(byId('currentHum')).not.toHaveClass('text-danger');
  });

  it('rules arriving after a reading recolour the last reading', async () => {
    const d = deferred(200, RULES);
    setup({ routes: { 'GET /api/rules': () => d.promise } });
    reading(41, 50);
    expect(byId('currentTemp')).not.toHaveClass('text-danger');
    await act(async () => {
      d.release();
    });
    await waitFor(() => expect(byId('currentTemp')).toHaveClass('text-danger'));
  });

  it('failed rules request leaves colours normal', async () => {
    const { calls } = setup({ routes: rulesGet(500, { error: 'x' }) });
    await waitFor(() => expect(calls.some((c) => c.url === '/api/rules')).toBe(true));
    await waitFor(() => expect(byId('modeBadge')).toHaveTextContent('Chế độ: chưa rõ'));
    reading(99, 99);
    expect(byId('currentTemp')).toHaveTextContent('99.0 °C');
    expect(byId('currentTemp')).not.toHaveClass('text-danger');
    expect(byId('currentTemp')).not.toHaveClass('text-warning');
    expect(byId('currentHum')).not.toHaveClass('text-danger');
  });

  it('loading rules after a sensor error keeps Lỗi cảm biến', async () => {
    const d = deferred(200, RULES);
    setup({ routes: { 'GET /api/rules': () => d.promise } });
    act(() => {
      mqttMock.clients[0].emit(
        'message',
        TOPIC,
        Buffer.from(JSON.stringify({ water_leak: true, sensor_error: 'dht22' }))
      );
    });
    await act(async () => {
      d.release();
    });
    await waitFor(() => expect(byId('modeBadge')).toHaveTextContent('Chế độ: Tự động'));
    for (const id of ['currentTemp', 'currentHum']) {
      expect(byId(id)).toHaveTextContent('Lỗi cảm biến');
      expect(byId(id)).not.toHaveClass('text-warning');
      expect(byId(id)).not.toHaveClass('text-danger');
    }
    expect(byId('currentWater')).toHaveTextContent('CẢNH BÁO RÒ NƯỚC');
  });
});

describe('mode badge', () => {
  it('shows Tự động with bg-info', async () => {
    setup({ routes: rulesGet(200, { mode: 'auto' }) });
    await waitFor(() => expect(byId('modeBadge')).toHaveTextContent('Chế độ: Tự động'));
    expect(byId('modeBadge')).toHaveClass('bg-info');
    expect(byId('modeBadge')).not.toHaveClass('bg-secondary');
  });

  it('shows Thủ công with bg-warning', async () => {
    setup({ routes: rulesGet(200, { mode: 'manual' }) });
    await waitFor(() => expect(byId('modeBadge')).toHaveTextContent('Chế độ: Thủ công'));
    expect(byId('modeBadge')).toHaveClass('bg-warning');
  });

  it('shows chưa rõ with bg-secondary on failure', async () => {
    const { calls } = setup({ routes: rulesGet(500, { error: 'x' }) });
    await waitFor(() => expect(calls.some((c) => c.url === '/api/rules')).toBe(true));
    expect(byId('modeBadge')).toHaveTextContent('Chế độ: chưa rõ');
    expect(byId('modeBadge')).toHaveClass('bg-secondary');
  });

  it('shows chưa rõ for an unknown mode value', async () => {
    const { calls } = setup({ routes: rulesGet(200, { mode: 'toString' }) });
    await waitFor(() => expect(calls.some((c) => c.url === '/api/rules')).toBe(true));
    await act(async () => {});
    expect(byId('modeBadge')).toHaveTextContent('Chế độ: chưa rõ');
    expect(byId('modeBadge')).toHaveClass('bg-secondary');
  });
});

describe('rules card', () => {
  it('rules card hidden for role user', async () => {
    const { calls } = setup({ routes: rulesGet(200, FULL_RULES), storage: USER });
    await waitFor(() => expect(byId('modeBadge')).toHaveTextContent('Chế độ: Thủ công'));
    expect(calls.some((c) => c.url === '/api/rules')).toBe(true);
    expect(byId('rulesCard')).toBeNull();
  });

  it('admin sees form filled from GET /api/rules', async () => {
    await adminReady();
    expect(byId('rulesCard')).toBeInTheDocument();
    expect(byId('fan_temp_threshold')).toHaveValue(40);
    expect(byId('critical_temp_threshold')).toHaveValue(55);
    expect(byId('humidity_alert_threshold')).toHaveValue(80);
    expect(byId('fan_rule_enabled')).toBeChecked();
    expect(byId('leak_alarm_enabled')).not.toBeChecked();
    expect(byId('humidity_alarm_enabled')).toBeChecked();
    expect(byId('critical_power_enabled')).not.toBeChecked();
    expect(byId('mode')).toHaveValue('manual');
    expect(byId('rulesMsg')).toBeEmptyDOMElement();
  });

  it('save disabled until rules loaded; load failure shows message and no PUT', async () => {
    const { calls } = setup({ routes: rulesGet(500, { error: 'x' }), storage: ADMIN, hash: '#/control' });
    expect(byId('saveRules')).toBeDisabled();
    await waitFor(() => expect(byId('rulesMsg')).toHaveTextContent(LOAD_FAIL_MSG));
    expect(byId('rulesMsg')).toHaveClass('alert-danger');
    expect(byId('saveRules')).toBeDisabled();
    fireEvent.submit(byId('rulesForm'));
    expect(putCalls(calls)).toHaveLength(0);
    expect(byId('rulesMsg')).toHaveTextContent(LOAD_FAIL_MSG);
    expect(byId('saveRules')).toBeDisabled();
  });

  it('save sends PUT with numbers and booleans only', async () => {
    const { calls } = await adminReady({ status: 200, body: FULL_RULES });
    const user = userEvent.setup();
    await user.clear(byId('fan_temp_threshold'));
    await user.type(byId('fan_temp_threshold'), '42.5');
    await user.click(byId('leak_alarm_enabled'));
    await user.click(byId('saveRules'));
    await waitFor(() => expect(putCalls(calls)).toHaveLength(1));
    const call = putCalls(calls)[0];
    expect(call.url).toBe('/api/rules');
    const body = JSON.parse(call.body);
    expect(Object.keys(body).sort()).toEqual(ALLOWED.slice().sort());
    expect(body).toEqual({
      fan_temp_threshold: 42.5,
      critical_temp_threshold: 55,
      humidity_alert_threshold: 80,
      fan_rule_enabled: true,
      leak_alarm_enabled: true,
      humidity_alarm_enabled: true,
      critical_power_enabled: false,
      mode: 'manual',
    });
  });

  it('client blocks fan >= critical without request', async () => {
    const { calls } = await adminReady({ status: 200, body: FULL_RULES });
    const user = userEvent.setup();
    await user.clear(byId('fan_temp_threshold'));
    await user.type(byId('fan_temp_threshold'), '60');
    await user.click(byId('saveRules'));
    expect(putCalls(calls)).toHaveLength(0);
    expect(byId('rulesMsg')).toHaveClass('alert-danger');
    const items = within(byId('rulesMsg')).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['Ngưỡng bật quạt phải nhỏ hơn ngưỡng nguy hiểm']);
  });

  it('validateRuleForm checks range and finiteness', () => {
    expect(
      validateRuleForm({ fan_temp_threshold: 40, critical_temp_threshold: 50, humidity_alert_threshold: 80 })
    ).toEqual([]);
    const errs = validateRuleForm({
      fan_temp_threshold: NaN,
      critical_temp_threshold: 101,
      humidity_alert_threshold: -1,
    });
    expect(errs).toHaveLength(3);
    errs.forEach((e) => expect(e).toMatch(/phải từ 0 đến 100/));
  });

  it('an empty threshold field is rejected without request', async () => {
    const { calls } = await adminReady({ status: 200, body: FULL_RULES });
    const user = userEvent.setup();
    await user.clear(byId('humidity_alert_threshold'));
    await user.click(byId('saveRules'));
    expect(putCalls(calls)).toHaveLength(0);
    expect(byId('rulesMsg')).toHaveTextContent('Ngưỡng cảnh báo độ ẩm phải từ 0 đến 100');
  });

  it('400 shows server errors list', async () => {
    await adminReady({ status: 400, body: { message: 'Dữ liệu không hợp lệ', errors: ['Lỗi một', 'Lỗi hai'] } });
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() => expect(within(byId('rulesMsg')).getAllByRole('listitem')).toHaveLength(2));
    expect(byId('rulesMsg')).toHaveClass('alert-danger');
    expect(within(byId('rulesMsg')).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Lỗi một',
      'Lỗi hai',
    ]);
    expect(byId('saveRules')).toBeEnabled();
  });

  it('400 without errors falls back to message, then to the default message', async () => {
    await adminReady({ status: 400, body: { message: 'Dữ liệu không hợp lệ' } });
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() =>
      expect(within(byId('rulesMsg')).getByRole('listitem')).toHaveTextContent('Dữ liệu không hợp lệ')
    );
  });

  it('400 with no errors and no message shows the default message', async () => {
    await adminReady({ status: 400, body: {} });
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() =>
      expect(within(byId('rulesMsg')).getByRole('listitem')).toHaveTextContent(
        'Không lưu được cấu hình, thử lại sau'
      )
    );
  });

  it('403 shows Cần quyền Admin', async () => {
    await adminReady({ status: 403, body: { message: 'Cần quyền Admin để thực hiện thao tác này.' } });
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() => expect(byId('rulesMsg')).toHaveTextContent(/^Cần quyền Admin$/));
    expect(byId('rulesMsg')).toHaveClass('alert-danger');
  });

  it('500 shows Không lưu được cấu hình, thử lại sau', async () => {
    await adminReady({ status: 500, body: { message: 'boom' } });
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() => expect(byId('rulesMsg')).toHaveTextContent('Không lưu được cấu hình, thử lại sau'));
    expect(byId('rulesMsg')).toHaveClass('alert-danger');
  });

  it('success shows Đã lưu cấu hình, updates mode badge and colours', async () => {
    await adminReady({ status: 200, body: { ...FULL_RULES, fan_temp_threshold: 30, mode: 'auto' } });
    expect(byId('liveMode')).toHaveTextContent('Chế độ: Thủ công');
    reading(35, 50);
    expect(byId('liveTemp')).not.toHaveClass('text-warning');
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() => expect(byId('rulesMsg')).toHaveTextContent('Đã lưu cấu hình'));
    expect(byId('rulesMsg')).toHaveClass('alert-success');
    expect(byId('liveMode')).toHaveTextContent('Chế độ: Tự động');
    expect(byId('liveMode')).toHaveClass('bg-info');
    expect(byId('liveTemp')).toHaveClass('text-warning');
    expect(byId('saveRules')).toBeEnabled();
  });

  it('save button disabled while PUT pending', async () => {
    const d = deferred(200, FULL_RULES);
    await adminReady(() => d.promise);
    await userEvent.setup().click(byId('saveRules'));
    await waitFor(() => expect(byId('saveRules')).toBeDisabled());
    await act(async () => {
      d.release();
    });
    await waitFor(() => expect(byId('saveRules')).toBeEnabled());
    expect(byId('rulesMsg')).toHaveTextContent('Đã lưu cấu hình');
  });
});

describe('static checks', () => {
  it('no hard-coded 33 in src', () => {
    const root = path.resolve(__dirname, '..', 'src');
    const files = [];
    (function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
      }
    })(root);
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/\b33\b/);
    }
  });
});
