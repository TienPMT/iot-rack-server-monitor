import { formatOneDecimal, formatVnClock } from '../lib/format.js';
import { SENSOR_ERROR_TEXT } from '../lib/deviceBadge.js';
import { LEVEL_CLASSES, tempLevel, humidityLevel } from '../lib/telemetry.js';

// Một ô số đo kiểu Grafana stat panel: đầu ô (biểu tượng + tên), con số lớn tô theo mức ngưỡng, dòng bằng chứng bên dưới.
// Mức warn/critical đổi viền và nền cả ô (CSS theo .level-*), không có vạch một bên.
function Board({ id, icon, label, level, valueId, valueCls, value, children }) {
  return (
    <div className="col-12 col-md-4">
      <div id={id} className={'card metric-board h-100 level-' + level}>
        <div className="panel-head">
          <h2 className="panel-title">
            <i className={'bi ' + icon} aria-hidden="true" /> {label}
          </h2>
        </div>
        <div className="panel-body">
          <p id={valueId} className={'metric-value ' + valueCls}>{value}</p>
          <div className="metric-evidence">{children}</div>
        </div>
      </div>
    </div>
  );
}

// Port applyTelemetry + applyLevels của Frontend/app.js. Ngưỡng lấy từ rules của máy chủ, không viết cứng.
export default function MetricCards({ reading, rules }) {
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

  return (
    <>
    <p id="metricsUpdatedAt" className="metrics-updated small text-muted mb-2">
      <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />
      {reading ? 'Cập nhật lúc ' + formatVnClock(reading.at) : 'Đang chờ số đo đầu tiên...'}
    </p>
    <div className="row g-3 mb-3">
      <Board id="tempBoard" icon="bi-thermometer-half" label="Nhiệt độ" level={tLevel} valueId="currentTemp" valueCls={tempCls} value={tempText}>
        {rules ? (
          <span id="tempThresholds">
            Quạt &gt; {rules.fan_temp_threshold} °C · Nguy hiểm &gt; {rules.critical_temp_threshold} °C
          </span>
        ) : (
          'Đang tải ngưỡng từ máy chủ'
        )}
      </Board>
      <Board id="humBoard" icon="bi-moisture" label="Độ ẩm" level={hLevel} valueId="currentHum" valueCls={humCls} value={humText}>
        {rules ? <span id="humThresholds">Cảnh báo &gt; {rules.humidity_alert_threshold} %</span> : 'Đang tải ngưỡng từ máy chủ'}
      </Board>
      <Board id="leakBoard" icon="bi-droplet-half" label="Rò nước" level={wLevel} valueId="currentWater" valueCls={waterCls} value={waterText}>
        Cảm biến rò nước
      </Board>
    </div>
    </>
  );
}
