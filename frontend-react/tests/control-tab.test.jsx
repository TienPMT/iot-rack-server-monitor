import { describe, it, expect } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { mqttMock } from './helpers/mqttMock.js';
import { NAV_LABEL } from '../src/lib/navigation.js';

const TOPIC = 'rack01/telemetry';
const RULES = {
  fan_temp_threshold: 30,
  critical_temp_threshold: 40,
  humidity_alert_threshold: 80,
  fan_rule_enabled: true,
  leak_alarm_enabled: true,
  humidity_alarm_enabled: true,
  critical_power_enabled: false,
  mode: 'manual',
};
const byId = (id) => document.getElementById(id);
const nav = () => screen.getByRole('navigation', { name: NAV_LABEL });
const tabNames = () => within(nav()).getAllByRole('link').map((a) => a.textContent);

function setup({ role = 'admin', hash = '#/control', routes = {} } = {}) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  installFetch({ 'GET /api/rules': { status: 200, body: RULES }, ...routes });
  return renderApp({ storage: { token: 't', role }, hash });
}

function reading(t, h, leak = false) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify({ temperature: t, humidity: h, water_leak: leak })));
  });
}

describe('control tab', () => {
  it('admin sees the Điều khiển tab second, right after Tổng quan', () => {
    setup();
    expect(tabNames().slice(0, 2)).toEqual(['Tổng quan', 'Điều khiển']);
    expect(within(nav()).getByRole('link', { name: 'Điều khiển' })).toHaveAttribute('aria-current', 'page');
  });

  it('user does not see the tab', () => {
    setup({ role: 'user', hash: '#/' });
    expect(tabNames()).toEqual(['Tổng quan']);
  });

  it('user who deep-links #/control goes back to the overview with a single MQTT connection', async () => {
    setup({ role: 'user' });
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(byId('statusStrip')).not.toBeNull();
    expect(byId('controlPage')).toBeNull();
    expect(mqttMock.clients).toHaveLength(1);
  });

  it('lays out the live strip, then rules and control panels, then the stats cards', () => {
    setup();
    const main = byId('controlPage');
    expect(main.tagName).toBe('MAIN');
    expect(main).toHaveClass('container-xl', 'pt-3');
    const kids = Array.from(main.children).map((c) => c.id);
    expect(kids).toEqual(['liveSection', 'controlPanels', 'controlStats']);
    expect(byId('rulesCard').closest('.col-xl-7').parentElement).toBe(byId('controlPanels'));
    expect(byId('controlCard').closest('.col-xl-5').parentElement).toBe(byId('controlPanels'));
    expect(byId('controlPanels')).toHaveClass('row', 'g-3');
    expect(byId('controlStats')).toHaveClass('row', 'g-3');
    expect(byId('lastCommandCard').closest('.col-xl-6').parentElement).toBe(byId('controlStats'));
    expect(byId('latencyCard').closest('.col-xl-6').parentElement).toBe(byId('controlStats'));
    expect(byId('statusStrip')).toBeNull();
  });

  it('live readings update in real time', async () => {
    setup();
    await waitFor(() => expect(byId('liveMode')).toHaveTextContent('Chế độ: Thủ công'));
    reading(25, 50);
    expect(byId('liveTemp')).toHaveTextContent('25.0 °C');
    reading(35, 85);
    expect(byId('liveTemp')).toHaveTextContent('35.0 °C');
    expect(byId('liveTemp')).toHaveClass('text-warning');
    expect(byId('liveHum')).toHaveTextContent('85.0 %');
  });

  it('the alert banner sits right below the live section', async () => {
    setup();
    await waitFor(() => expect(byId('liveMode')).toHaveTextContent('Chế độ: Thủ công'));
    reading(45, 50);
    const banner = byId('alertBanner');
    expect(banner).not.toBeNull();
    expect(byId('liveSection').nextElementSibling).toBe(banner);
    expect(banner.nextElementSibling).toBe(byId('controlPanels'));
  });

  it('switching between the two tabs keeps one MQTT connection and never ends it', async () => {
    setup();
    fireEvent.click(within(nav()).getByRole('link', { name: 'Tổng quan' }));
    await waitFor(() => expect(byId('statusStrip')).not.toBeNull());
    fireEvent.click(within(nav()).getByRole('link', { name: 'Điều khiển' }));
    await waitFor(() => expect(byId('controlPage')).not.toBeNull());
    expect(mqttMock.clients).toHaveLength(1);
    expect(mqttMock.clients[0].end).not.toHaveBeenCalled();
  });

  it('a manual command sent here shows in the overview event board with its cmd_id', async () => {
    setup({
      routes: {
        'POST /api/control': { status: 200, body: { commands: { fan: 'ON', alarm: 'OFF' }, cmd_id: 'c42' } },
      },
    });
    await act(async () => {
      fireEvent.click(byId('sendCmd'));
    });
    await waitFor(() => expect(byId('lastCmd')).toHaveTextContent('c42'));
    fireEvent.click(within(nav()).getByRole('link', { name: 'Tổng quan' }));
    await waitFor(() => expect(byId('eventBoard')).toHaveTextContent('Lệnh tay: quạt BẬT, còi TẮT · cmd_id c42'));
  });

  it.each(['#/commands', '#/users', '#/audit'])('does not open MQTT on the admin page %s', (hash) => {
    setup({ hash });
    expect(mqttMock.clients).toHaveLength(0);
  });
});
