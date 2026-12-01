import { isFiniteNumber } from './format.js';

// DHT22 failed: the device still reports water_leak but no temperature/humidity.
function isSensorErrorPacket(obj) {
  return (
    typeof obj.sensor_error === 'string' &&
    obj.sensor_error !== '' &&
    typeof obj.water_leak === 'boolean' &&
    !isFiniteNumber(obj.temperature) &&
    !isFiniteNumber(obj.humidity)
  );
}

export function parseTelemetry(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch (_) {
    return null;
  }
  if (!obj || typeof obj !== 'object') return null;
  if (isSensorErrorPacket(obj)) {
    return { sensor_error: obj.sensor_error, water_leak: obj.water_leak };
  }
  if (!isFiniteNumber(obj.temperature) || !isFiniteNumber(obj.humidity)) return null;
  if (typeof obj.water_leak !== 'boolean') return null;
  return { temperature: obj.temperature, humidity: obj.humidity, water_leak: obj.water_leak };
}

export const LEVEL_CLASSES = { warn: 'text-warning', critical: 'text-danger' };

export function tempLevel(t, rules) {
  if (!rules) return 'normal';
  if (t > rules.critical_temp_threshold) return 'critical';
  if (t > rules.fan_temp_threshold) return 'warn';
  return 'normal';
}

export function humidityLevel(h, rules) {
  if (!rules) return 'normal';
  if (h > rules.humidity_alert_threshold) return 'critical';
  return 'normal';
}
