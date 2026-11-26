import { useEffect, useRef, useState } from 'react';
import { getRackConfig, DEFAULT_TELEMETRY_TOPIC } from '../lib/rackConfig.js';
import { connectMqtt } from '../lib/mqttClient.js';
import { parseTelemetry } from '../lib/telemetry.js';

export const MQTT_INIT_FAIL_MSG = 'Không khởi tạo được MQTT';
export const MQTT_MISSING_CONFIG_MSG = 'Thiếu cấu hình MQTT (Frontend/config.js)';

// Port connectMqtt() của Frontend/app.js. Trả về { statusText }.
export function useTelemetry({ enabled = true, onReading, onDisconnect } = {}) {
  const [statusText, setStatusText] = useState('');
  const callbacks = useRef({ onReading, onDisconnect });
  callbacks.current = { onReading, onDisconnect };

  useEffect(() => {
    if (!enabled) return undefined;

    const cfg = getRackConfig();
    if (!cfg || !cfg.mqttUrl) {
      setStatusText(MQTT_MISSING_CONFIG_MSG);
      return undefined;
    }

    const topic = cfg.telemetryTopic || DEFAULT_TELEMETRY_TOPIC;
    let alive = true;
    let client = null;
    const setStatus = (text) => {
      if (alive) setStatusText(text);
    };
    const disconnected = () => {
      setStatus('Mất kết nối MQTT');
      if (alive && callbacks.current.onDisconnect) callbacks.current.onDisconnect();
    };

    setStatusText('Đang kết nối MQTT...');
    try {
      client = connectMqtt(cfg.mqttUrl, {
        clientId: 'web_dashboard_' + Math.random().toString(16).slice(2, 10),
        username: cfg.mqttUsername,
        password: cfg.mqttPassword,
        clean: true,
      });

      client.on('connect', () => {
        client.subscribe(topic);
        setStatus('Đã kết nối MQTT');
      });
      client.on('reconnect', () => setStatus('Đang kết nối lại MQTT...'));
      client.on('offline', disconnected);
      client.on('close', disconnected);
      client.on('error', () => setStatus('Lỗi kết nối MQTT'));
      client.on('message', (msgTopic, message) => {
        if (!alive || msgTopic !== topic) return;
        const reading = parseTelemetry(String(message));
        if (reading && callbacks.current.onReading) callbacks.current.onReading(reading);
      });
    } catch (_) {
      setStatusText(MQTT_INIT_FAIL_MSG);
      if (client) {
        try {
          client.end(true);
        } catch (__) {
          /* ignore */
        }
        client = null;
      }
    }

    return () => {
      alive = false;
      if (client) client.end(true);
    };
  }, [enabled]);

  return { statusText };
}
