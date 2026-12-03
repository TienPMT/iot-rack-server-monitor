import { formatVnClock } from '../lib/format.js';
import { readingView } from '../lib/telemetry.js';
import { badgeDotClass } from './StatusStrip.jsx';

const LEVEL_DOTS = { idle: 'dot-idle', normal: 'dot-ok', warn: 'dot-warn', critical: 'dot-crit' };

// Ô nhỏ cùng markup với StatusStrip (không thêm CSS); chấm màu lấy từ dot.
function Tile({ icon, dot, valueId, valueCls = '', value, caption }) {
  return (
    <div className="col-6 col-md-4 col-xl">
      <div className="stat-tile h-100">
        <span className="stat-icon" aria-hidden="true">
          <i className={'bi ' + icon} />
        </span>
        <div className="stat-body">
          <div className="stat-value status-chip">
            <span className={'status-dot ' + dot} aria-hidden="true" />
            <span id={valueId} className={'stat-text ' + valueCls}>{value}</span>
          </div>
          <div className="stat-sub">{caption}</div>
        </div>
      </div>
    </div>
  );
}

// Dải số đo gọn cho tab Điều khiển: nhiệt độ, độ ẩm, rò nước, thiết bị, chế độ.
export default function LiveStrip({ reading, rules, badge, modeInfo }) {
  const v = readingView(reading, rules);
  return (
    <section id="liveSection">
      <p id="liveUpdatedAt" className="metrics-updated small text-muted mb-2">
        <i className="bi bi-arrow-repeat me-1" aria-hidden="true" />
        {reading ? 'Cập nhật lúc ' + formatVnClock(reading.at) : 'Đang chờ số đo đầu tiên...'}
      </p>
      <div id="liveStrip" className="row g-2 mb-3">
        <Tile icon="bi-thermometer-half" dot={LEVEL_DOTS[v.tLevel]} valueId="liveTemp" valueCls={v.tempCls} value={v.tempText} caption="Nhiệt độ" />
        <Tile icon="bi-moisture" dot={LEVEL_DOTS[v.hLevel]} valueId="liveHum" valueCls={v.humCls} value={v.humText} caption="Độ ẩm" />
        <Tile icon="bi-droplet-half" dot={LEVEL_DOTS[v.wLevel]} valueId="liveWater" valueCls={v.waterCls} value={v.waterText} caption="Rò nước" />
        <Tile icon="bi-cpu" dot={badgeDotClass(badge.cls)} valueId="liveDevice" valueCls={badge.cls} value={badge.text} caption="Thiết bị" />
        <Tile icon="bi-sliders" dot={badgeDotClass(modeInfo.cls)} valueId="liveMode" valueCls={modeInfo.cls} value={modeInfo.text} caption="Chế độ" />
      </div>
    </section>
  );
}
