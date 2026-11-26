import { formatOneDecimal } from '../lib/format.js';
import { SENSOR_ERROR_TEXT } from '../lib/deviceBadge.js';
import { LEVEL_CLASSES, tempLevel, humidityLevel } from '../lib/telemetry.js';

// Port applyTelemetry + applyLevels của Frontend/app.js.
export default function MetricCards({ reading, rules }) {
  let tempText = '-- °C';
  let humText = '-- %';
  let tempCls = '';
  let humCls = '';
  let waterText = '--';
  let waterCls = 'text-muted';

  if (reading) {
    if (reading.sensor_error) {
      tempText = SENSOR_ERROR_TEXT;
      humText = SENSOR_ERROR_TEXT;
    } else {
      tempText = formatOneDecimal(reading.temperature) + ' °C';
      humText = formatOneDecimal(reading.humidity) + ' %';
      tempCls = LEVEL_CLASSES[tempLevel(reading.temperature, rules)] || '';
      humCls = LEVEL_CLASSES[humidityLevel(reading.humidity, rules)] || '';
    }
    if (reading.water_leak) {
      waterText = 'CẢNH BÁO RÒ NƯỚC';
      waterCls = 'alert-text';
    } else {
      waterText = 'An toàn';
      waterCls = 'text-success';
    }
  }

  return (
    <div className="row mb-4">
      <div className="col-md-4 mb-3">
        <div className="card shadow-sm p-3 text-center">
          <h5>Nhiệt Độ</h5>
          <h2 id="currentTemp" className={tempCls}>{tempText}</h2>
        </div>
      </div>
      <div className="col-md-4 mb-3">
        <div className="card shadow-sm p-3 text-center">
          <h5>Độ Ẩm</h5>
          <h2 id="currentHum" className={humCls}>{humText}</h2>
        </div>
      </div>
      <div className="col-md-4 mb-3">
        <div className="card shadow-sm p-3 text-center">
          <h5>Rò Rỉ Nước</h5>
          <h2 id="currentWater" className={waterCls}>{waterText}</h2>
        </div>
      </div>
    </div>
  );
}
