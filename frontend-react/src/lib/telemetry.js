import { isFiniteNumber, formatOneDecimal } from './format.js';
import { SENSOR_ERROR_TEXT } from './deviceBadge.js';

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

// Chữ, class màu và mức ngưỡng của ba số đo; dùng chung cho MetricCards và LiveStrip.
export function readingView(reading, rules) {
  let tempText = '-- °C';
  let humText = '-- %';
  let tempCls = '';
  let humCls = '';
  let waterText = '--';
  let waterCls = 'text-muted';
  let tLevel = 'idle';
  let hLevel = 'idle';
  let wLevel = 'idle';

  if (reading) {
    if (reading.sensor_error) {
      tempText = SENSOR_ERROR_TEXT;
      humText = SENSOR_ERROR_TEXT;
      tLevel = 'warn';
      hLevel = 'warn';
    } else {
      tempText = formatOneDecimal(reading.temperature) + ' °C';
      humText = formatOneDecimal(reading.humidity) + ' %';
      tLevel = tempLevel(reading.temperature, rules);
      hLevel = humidityLevel(reading.humidity, rules);
      tempCls = LEVEL_CLASSES[tLevel] || '';
      humCls = LEVEL_CLASSES[hLevel] || '';
    }
    if (reading.water_leak) {
      waterText = 'CẢNH BÁO RÒ NƯỚC';
      waterCls = 'alert-text';
      wLevel = 'critical';
    } else {
      waterText = 'An toàn';
      waterCls = 'text-success';
      wLevel = 'normal';
    }
  }
  return { tempText, tempCls, tLevel, humText, humCls, hLevel, waterText, waterCls, wLevel };
}
