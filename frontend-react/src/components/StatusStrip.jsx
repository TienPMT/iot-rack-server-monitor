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

// Ô: hình vuông biểu tượng bên trái; bên phải giá trị (kèm chấm trạng thái) và dòng chú thích mờ bên dưới.
function Tile({ icon, dot, valueId, valueCls = '', value, caption }) {
  return (
    <div className="col-6 col-lg-3">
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

// Dải trạng thái: bốn ô nhỏ Thiết bị · MQTT · Chế độ · Lần cuối nhận (nhãn nằm trong chú thích, không lặp lại giá trị).
export default function StatusStrip({ badge, modeInfo, mqttStatus, lastSeenAt }) {
  const now = useNow(1000);
  const seen = relativeTime(lastSeenAt, now);
  return (
    <div id="statusStrip" className="row g-3 mb-3">
      <Tile
        icon="bi-cpu"
        dot={badgeDotClass(badge.cls)}
        valueId="deviceBadge"
        valueCls={badge.cls}
        value={badge.text}
        caption="ESP32 · rack01/telemetry"
      />
      <Tile
        icon="bi-broadcast"
        dot={mqttDotClass(mqttStatus)}
        valueId="mqttStatus"
        value={mqttStatus}
        caption="Số đo thời gian thực"
      />
      <Tile
        icon="bi-sliders"
        dot={badgeDotClass(modeInfo.cls)}
        valueId="modeBadge"
        valueCls={modeInfo.cls}
        value={modeInfo.text}
        caption="Quy tắc chạy trên máy chủ"
      />
      <Tile
        icon="bi-clock-history"
        dot={lastSeenDot(lastSeenAt, now)}
        valueId="lastSeen"
        value={seen || LAST_SEEN_EMPTY}
        caption="Lần cuối nhận số đo"
      />
    </div>
  );
}
