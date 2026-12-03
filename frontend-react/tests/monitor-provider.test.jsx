import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, act, waitFor } from '@testing-library/react';
import MonitorProvider, { useMonitor } from '../src/components/MonitorProvider.jsx';
import { installFetch } from './helpers/fetchMock.js';
import { mqttMock } from './helpers/mqttMock.js';

const TOPIC = 'rack01/telemetry';
const RULES = {
  mode: 'auto',
  fan_temp_threshold: 30,
  critical_temp_threshold: 40,
  humidity_alert_threshold: 80,
};

let latest = null;
function Probe({ name = 'a' }) {
  const m = useMonitor();
  if (name === 'a') latest = m;
  return <span data-testid={'probe-' + name}>{m.statusText}</span>;
}

function setup(children = <Probe />) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: TOPIC };
  localStorage.setItem('token', 't');
  installFetch({
    'GET /api/rules': { status: 200, body: RULES },
    'GET /api/device/status': { status: 200, body: { online: true, events: [] } },
  });
  return render(<MonitorProvider>{children}</MonitorProvider>);
}

function reading(payload) {
  act(() => {
    mqttMock.clients[0].emit('message', TOPIC, Buffer.from(JSON.stringify(payload)));
  });
}

describe('MonitorProvider', () => {
  it('opens a single MQTT connection however many consumers read it', () => {
    setup(
      <>
        <Probe name="a" />
        <Probe name="b" />
      </>
    );
    expect(mqttMock.connect).toHaveBeenCalledTimes(1);
  });

  it('exposes the full context shape', async () => {
    setup();
    await waitFor(() => expect(latest.loaded).toBe(true));
    expect(Object.keys(latest).sort()).toEqual(
      [
        'status', 'rules', 'loaded', 'loadFailed', 'setRules', 'reload', 'lastReading',
        'staleFlag', 'sessionEvents', 'postEvents', 'statusText', 'alerts', 'lastSeenAt',
      ].sort()
    );
    expect(latest.rules).toEqual(RULES);
    expect(latest.lastReading).toBeNull();
  });

  it('derives alerts and lastSeenAt from the latest reading', async () => {
    setup();
    await waitFor(() => expect(latest.loaded).toBe(true));
    reading({ temperature: 45, humidity: 50, water_leak: false });
    expect(latest.lastReading).toMatchObject({ temperature: 45, seq: 1 });
    expect(latest.alerts.map((a) => [a.key, a.level])).toEqual([['temp', 'critical']]);
    expect(latest.lastSeenAt).toBe(latest.lastReading.at);
    expect(latest.staleFlag).toBe(false);
  });

  it('records alert onsets as session events and postEvents prepends events', async () => {
    setup();
    await waitFor(() => expect(latest.loaded).toBe(true));
    reading({ temperature: 45, humidity: 50, water_leak: false });
    const onsets = latest.sessionEvents.length;
    expect(onsets).toBeGreaterThan(0);
    act(() => latest.postEvents([{ id: 'x', text: 'Lệnh thủ công' }]));
    expect(latest.sessionEvents).toHaveLength(onsets + 1);
    expect(latest.sessionEvents[0]).toEqual({ id: 'x', text: 'Lệnh thủ công' });
    act(() => latest.postEvents([]));
    expect(latest.sessionEvents).toHaveLength(onsets + 1);
  });

  it('throws when useMonitor is called outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow('useMonitor must be used inside MonitorProvider');
  });
});
