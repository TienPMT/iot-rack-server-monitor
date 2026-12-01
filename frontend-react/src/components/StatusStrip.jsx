import { useNow } from '../hooks/useNow.js';
import { relativeTime } from '../lib/insights.js';

const LAST_SEEN_EMPTY = 'Chưa có số liệu';
const FRESH_MS = 60 * 1000; // quá một phút chưa nhận gói nào thì chấm chuyển sang cảnh báo

// Màu chấm trạng thái MQTT theo chữ do useTelemetry trả về.
export function mqttDotClass(text) {
  if (text === 'Đã kết nối MQTT') return 'dot-ok';
  if (/^Đang kết nối/.test(text || '')) return 'dot-warn';
  if (!text) return 'dot-idle';
  return 'dot-crit';
}

// Màu chấm theo class huy hiệu Bootstrap mà deviceBadge.js / rules.js trả về (giữ nguyên để test và logic cũ không đổi).
export function badgeDotClass(cls) {
  if (/\bbg-(success|info)\b/.test(cls || '')) return 'dot-ok';
  if (/\bbg-warning\b/.test(cls || '')) return 'dot-warn';
  if (/\bbg-danger\b/.test(cls || '')) return 'dot-crit';
  return 'dot-idle';
}

function lastSeenDot(lastSeenAt, now) {
  if (lastSeenAt === null || lastSeenAt === undefined) return 'dot-idle';
  const t = lastSeenAt instanceof Date ? lastSeenAt.getTime() : typeof lastSeenAt === 'number' ? lastSeenAt : new Date(lastSeenAt).getTime();
  if (!Number.isFinite(t)) return 'dot-idle';
  return now - t > FRESH_MS ? 'dot-warn' : 'dot-ok';
}

function Tile({ label, dot, valueId, valueCls = '', value, sub }) {
  return (
    <div className="col-6 col-lg-3">
      <div className="stat-tile">
        <div className="stat-label">{label}</div>
        <div className="stat-value status-chip">
          <span className={'status-dot ' + dot} aria-hidden="true" />
          <span id={valueId} className={'stat-text ' + valueCls}>{value}</span>
        </div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

// Dải trạng thái: bốn ô nhỏ Thiết bị · MQTT · Chế độ · Lần cuối nhận.
export default function StatusStrip({ badge, modeInfo, mqttStatus, lastSeenAt }) {
  const now = useNow(1000);
  const seen = relativeTime(lastSeenAt, now);
  return (
    <div id="statusStrip" className="row g-3 mb-3">
      <Tile
        label="Thiết bị"
        dot={badgeDotClass(badge.cls)}
        valueId="deviceBadge"
        valueCls={badge.cls}
        value={badge.text}
        sub="ESP32 · rack01/telemetry"
      />
      <Tile label="MQTT" dot={mqttDotClass(mqttStatus)} valueId="mqttStatus" value={mqttStatus} />
      <Tile label="Chế độ" dot={badgeDotClass(modeInfo.cls)} valueId="modeBadge" valueCls={modeInfo.cls} value={modeInfo.text} />
      <Tile
        label="Lần cuối nhận"
        dot={lastSeenDot(lastSeenAt, now)}
        valueId="lastSeen"
        value={seen || LAST_SEEN_EMPTY}
      />
    </div>
  );
}
