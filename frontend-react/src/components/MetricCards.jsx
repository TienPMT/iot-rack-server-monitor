import { formatOneDecimal } from '../lib/format.js';
import { SENSOR_ERROR_TEXT } from '../lib/deviceBadge.js';
import { LEVEL_CLASSES, tempLevel, humidityLevel } from '../lib/telemetry.js';
import { gaugePercent, sparkPath } from '../lib/insights.js';

// Thang của vòng gauge (chỉ để vẽ, không phải ngưỡng cảnh báo).
const TEMP_SCALE = [0, 60];
const HUM_SCALE = [0, 100];
const RING_R = 30;
const RING_C = 2 * Math.PI * RING_R;
const SPARK_W = 160;
const SPARK_H = 32;

function Ring({ id, percent, level, label, unit }) {
  return (
    <svg
      id={id}
      className={'gauge-ring ring-' + level}
      viewBox="0 0 72 72"
      width="72"
      height="72"
      role="img"
      aria-label={label}
    >
      <circle className="ring-track" cx="36" cy="36" r={RING_R} />
      <circle
        className="ring-value"
        cx="36"
        cy="36"
        r={RING_R}
        strokeDasharray={RING_C.toFixed(2)}
        strokeDashoffset={(RING_C * (1 - percent / 100)).toFixed(2)}
        transform="rotate(-90 36 36)"
      />
      <text x="36" y="40" textAnchor="middle" className="ring-text">
        {unit}
      </text>
    </svg>
  );
}

function Sparkline({ id, values, level }) {
  const d = sparkPath(values, SPARK_W, SPARK_H);
  if (!d) {
    return <small className="spark-empty text-body-secondary">Biểu đồ nhỏ hiện sau 2 lần đo realtime</small>;
  }
  return (
    <svg
      id={id}
      className={'sparkline spark-' + level}
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

// Port applyTelemetry + applyLevels của Frontend/app.js, thêm gauge, ngưỡng và sparkline.
// recent: các lần đo realtime hợp lệ gần nhất (insights.pushRecent).
export default function MetricCards({ reading, rules, recent = [] }) {
  let tempText = '-- °C';
  let humText = '-- %';
  let tempCls = '';
  let humCls = '';
  let waterText = '--';
  let waterCls = 'text-muted';
  let tLevel = 'idle';
  let hLevel = 'idle';
  let wLevel = 'idle';
  let tPct = 0;
  let hPct = 0;

  if (reading) {
    if (reading.sensor_error) {
      tempText = SENSOR_ERROR_TEXT;
      humText = SENSOR_ERROR_TEXT;
      tLevel = 'warn';
      hLevel = 'warn';
    } else {
      tempText = formatOneDecimal(reading.temperature) + ' °C';
      humText = formatOneDecimal(reading.humidity) + ' %';
      const tl = tempLevel(reading.temperature, rules);
      const hl = humidityLevel(reading.humidity, rules);
      tempCls = LEVEL_CLASSES[tl] || '';
      humCls = LEVEL_CLASSES[hl] || '';
      tLevel = tl;
      hLevel = hl;
      tPct = gaugePercent(reading.temperature, ...TEMP_SCALE);
      hPct = gaugePercent(reading.humidity, ...HUM_SCALE);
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

  const ringLabel = (name, text) => (reading && !reading.sensor_error ? `${name} ${text}` : `${name} chưa có số liệu`);

  return (
    <div className="row g-3 mb-3">
      <div className="col-12 col-md-4">
        <div className={'card metric-card h-100 p-3 level-' + tLevel}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div className="min-w-0">
              <h5 className="metric-label">
                <i className="bi bi-thermometer-half card-title-icon" aria-hidden="true" /> Nhiệt Độ
              </h5>
              <h2 id="currentTemp" className={'metric-value ' + tempCls}>{tempText}</h2>
              {rules && (
                <small id="tempThresholds" className="text-body-secondary">
                  Quạt &gt; {rules.fan_temp_threshold} °C · Nguy hiểm &gt; {rules.critical_temp_threshold} °C
                </small>
              )}
            </div>
            <Ring id="tempRing" percent={tPct} level={tLevel} label={ringLabel('Nhiệt độ', tempText)} unit="°C" />
          </div>
          <Sparkline id="sparkTemp" values={recent.map((r) => r.temperature)} level={tLevel} />
        </div>
      </div>
      <div className="col-12 col-md-4">
        <div className={'card metric-card h-100 p-3 level-' + hLevel}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div className="min-w-0">
              <h5 className="metric-label">
                <i className="bi bi-moisture card-title-icon" aria-hidden="true" /> Độ Ẩm
              </h5>
              <h2 id="currentHum" className={'metric-value ' + humCls}>{humText}</h2>
              {rules && (
                <small id="humThresholds" className="text-body-secondary">
                  Cảnh báo &gt; {rules.humidity_alert_threshold} %
                </small>
              )}
            </div>
            <Ring id="humRing" percent={hPct} level={hLevel} label={ringLabel('Độ ẩm', humText)} unit="%" />
          </div>
          <Sparkline id="sparkHum" values={recent.map((r) => r.humidity)} level={hLevel} />
        </div>
      </div>
      <div className="col-12 col-md-4">
        <div className={'card metric-card h-100 p-3 level-' + wLevel}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div className="min-w-0">
              <h5 className="metric-label">
                <i className="bi bi-droplet-half card-title-icon" aria-hidden="true" /> Rò Rỉ Nước
              </h5>
              <h2 id="currentWater" className={'metric-value ' + waterCls}>{waterText}</h2>
              <small className="text-body-secondary">Cảm biến rò nước</small>
            </div>
            <span className={'leak-icon leak-' + wLevel} aria-hidden="true">
              <i className={'bi ' + (wLevel === 'critical' ? 'bi-exclamation-octagon-fill' : 'bi-shield-check')} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
