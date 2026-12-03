import { describe, it, expect } from 'vitest';
import { waitFor, act, fireEvent } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';

const ADMIN = { token: 't', role: 'admin' };
const USER = { token: 't', role: 'user' };
const RULES = {
  fan_temp_threshold: 40,
  critical_temp_threshold: 55,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: false,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'manual',
};
const GENERIC = 'Không gửi được lệnh, thử lại sau';
const IDLE = 'Chưa gửi lệnh nào trong phiên này';
const CONFLICT =
  'Đang ở chế độ Tự động: hãy chuyển sang Thủ công trong Cấu hình quy tắc trước khi điều khiển tay.';

const byId = (id) => document.getElementById(id);
const postCalls = (calls) => calls.filter((c) => c.method === 'POST' && c.url === '/api/control');
const rulesGets = (calls) => calls.filter((c) => c.method === 'GET' && c.url === '/api/rules').length;

async function setup({ control, rules = RULES, storage = ADMIN } = {}) {
  const routes = {};
  if (rules) routes['GET /api/rules'] = { status: 200, body: rules };
  if (control) routes['POST /api/control'] = control;
  const calls = installFetch(routes);
  renderApp({ storage, hash: '#/control' });
  await waitFor(() => expect(calls.some((c) => c.url === '/api/rules')).toBe(true));
  return calls;
}

async function send() {
  await act(async () => {
    fireEvent.click(byId('sendCmd'));
  });
}

function setSelects(fan, alarm) {
  fireEvent.change(byId('fanCmd'), { target: { value: fan } });
  fireEvent.change(byId('alarmCmd'), { target: { value: alarm } });
}

describe('control card', () => {
  it('is not rendered for role user', async () => {
    await setup({ storage: USER });
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(byId('controlCard')).toBeNull();
    expect(byId('sendCmd')).toBeNull();
  });

  it('admin sees defaults OFF/OFF with Vietnamese labels', async () => {
    await setup();
    expect(byId('controlCard')).toBeInTheDocument();
    expect(byId('fanCmd')).toHaveValue('OFF');
    expect(byId('alarmCmd')).toHaveValue('OFF');
    expect(byId('sendCmd')).toHaveTextContent('Gửi lệnh');
    expect(byId('lastCmd')).toHaveTextContent(IDLE);
    const opts = Array.from(byId('fanCmd').options).map((o) => [o.value, o.textContent]);
    expect(opts).toEqual([['ON', 'Bật'], ['OFF', 'Tắt']]);
  });

  it('sends both fan and alarm', async () => {
    const calls = await setup({
      control: { status: 200, body: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 'c1' } },
    });
    setSelects('ON', 'OFF');
    await send();
    expect(postCalls(calls)).toHaveLength(1);
    expect(JSON.parse(postCalls(calls)[0].body)).toEqual({ fan: 'ON', alarm: 'OFF' });
    setSelects('OFF', 'ON');
    await send();
    expect(JSON.parse(postCalls(calls)[1].body)).toEqual({ fan: 'OFF', alarm: 'ON' });
  });

  it('200 shows Lệnh gần nhất from the response and leaves controlMsg empty', async () => {
    await setup({
      control: { status: 200, body: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 7 } },
    });
    // Selects differ from the response on purpose: text must come from the response.
    setSelects('OFF', 'ON');
    await send();
    await waitFor(() =>
      expect(byId('lastCmd')).toHaveTextContent('Lệnh gần nhất: quạt ON, còi OFF (cmd_id 7)')
    );
    expect(byId('controlMsg')).toBeEmptyDOMElement();
  });

  it('success clears an earlier error message', async () => {
    let n = 0;
    await setup({
      control: async () =>
        ++n === 1
          ? { status: 500, body: null }
          : { status: 200, body: { commands: { fan: 'OFF', alarm: 'OFF' }, cmd_id: 'x' } },
    });
    await send();
    await waitFor(() => expect(byId('controlMsg')).toHaveTextContent(GENERIC));
    await send();
    await waitFor(() => expect(byId('controlMsg')).toBeEmptyDOMElement());
  });

  it('409 shows auto-mode message and re-fetches /api/rules', async () => {
    const calls = await setup({
      control: { status: 409, body: { message: 'x' } },
      rules: { ...RULES, mode: 'manual' },
    });
    await waitFor(() => expect(byId('saveRules')).toBeEnabled());
    expect(rulesGets(calls)).toBe(1);
    await send();
    await waitFor(() => expect(byId('controlMsg')).toHaveTextContent(CONFLICT));
    await waitFor(() => expect(rulesGets(calls)).toBe(2));
    expect(byId('lastCmd')).toHaveTextContent(IDLE);
  });

  it('503 shows the MQTT message', async () => {
    await setup({ control: { status: 503, body: { message: 'mqtt down' } } });
    await send();
    await waitFor(() =>
      expect(byId('controlMsg')).toHaveTextContent('Mất kết nối MQTT, chưa gửi được lệnh.')
    );
  });

  it('403 shows Cần quyền Admin', async () => {
    await setup({ control: { status: 403, body: { message: 'x' } } });
    await send();
    await waitFor(() => expect(byId('controlMsg')).toHaveTextContent('Cần quyền Admin'));
  });

  it('400 shows server errors joined by "; "', async () => {
    await setup({ control: { status: 400, body: { message: 'm', errors: ['Lỗi một', 'Lỗi hai'] } } });
    await send();
    await waitFor(() => expect(byId('controlMsg').textContent).toBe('Lỗi một; Lỗi hai'));
  });

  it('400 with only a message shows the message', async () => {
    await setup({ control: { status: 400, body: { message: 'Chỉ message' } } });
    await send();
    await waitFor(() => expect(byId('controlMsg').textContent).toBe('Chỉ message'));
  });

  it('500 shows the generic message', async () => {
    await setup({ control: { status: 500, body: { message: 'boom' } } });
    await send();
    await waitFor(() => expect(byId('controlMsg').textContent).toBe(GENERIC));
  });

  it('network failure shows the generic message', async () => {
    await setup({ control: { reject: true } });
    await send();
    await waitFor(() => expect(byId('controlMsg').textContent).toBe(GENERIC));
  });

  it('200 without cmd_id is treated as failure', async () => {
    await setup({ control: { status: 200, body: { commands: { fan: 'ON', alarm: 'ON' } } } });
    await send();
    await waitFor(() => expect(byId('controlMsg').textContent).toBe(GENERIC));
    expect(byId('lastCmd')).toHaveTextContent(IDLE);
  });

  it('button is disabled while sending and re-enabled after', async () => {
    let release;
    await setup({
      control: () =>
        new Promise((resolve) => {
          release = () =>
            resolve({ status: 200, body: { commands: { fan: 'OFF', alarm: 'OFF' }, cmd_id: 'z' } });
        }),
    });
    await send();
    await waitFor(() => expect(byId('sendCmd')).toBeDisabled());
    await act(async () => {
      release();
    });
    await waitFor(() => expect(byId('sendCmd')).toBeEnabled());
    expect(byId('lastCmd')).toHaveTextContent('cmd_id z');
  });

  it('shows no relay state text before any response (admin)', async () => {
    await setup();
    expect(byId('lastCmd')).toHaveTextContent(IDLE);
    expect(document.body.textContent).not.toMatch(/Đang bật|Đang tắt|Quạt đang/);
  });

  it('shows no relay state text before any response (user)', async () => {
    await setup({ storage: USER });
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(document.body.textContent).not.toMatch(/Đang bật|Đang tắt|Quạt đang/);
  });
});
