import ThemeToggle from './ThemeToggle.jsx';
import { useNow } from '../hooks/useNow.js';
import { relativeTime } from '../lib/insights.js';

const LAST_SEEN_EMPTY = 'Chưa có số liệu';

// Màu chấm trạng thái MQTT theo chữ do useTelemetry trả về.
export function mqttDotClass(text) {
  if (text === 'Đã kết nối MQTT') return 'dot-ok';
  if (/^Đang kết nối/.test(text || '')) return 'dot-warn';
  if (!text) return 'dot-idle';
  return 'dot-crit';
}

// Thanh trạng thái trên cùng: tên hệ thống, thiết bị, chế độ, MQTT, lần đo cuối, tài khoản.
export default function Header({ roleLabel, badge, modeInfo, mqttStatus, lastSeenAt, onLogout }) {
  const now = useNow(1000);
  const seen = relativeTime(lastSeenAt, now);
  return (
    <header className="rack-topbar mb-3">
      <div className="container-xl py-2">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <span className="brand-icon" aria-hidden="true">
              <i className="bi bi-hdd-rack" />
            </span>
            <div className="min-w-0">
              <h1 className="page-title fs-5 mb-0">Giám sát Tủ Rack Server - Node 01</h1>
              <small className="text-body-secondary">Bảng điều khiển IoT · ESP32</small>
            </div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span id="userRole" className="text-body-secondary text-nowrap small">
              <i className="bi bi-person-circle me-1" aria-hidden="true" />
              {roleLabel}
            </span>
            <ThemeToggle />
            <button id="logoutBtn" className="btn btn-outline-secondary btn-sm text-nowrap" onClick={onLogout}>
              Đăng xuất
            </button>
          </div>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
          <span id="deviceBadge" className={'badge text-nowrap ' + badge.cls}>{badge.text}</span>
          <span id="modeBadge" className={'badge text-nowrap ' + modeInfo.cls}>{modeInfo.text}</span>
          <span className="status-chip">
            <span className={'status-dot ' + mqttDotClass(mqttStatus)} aria-hidden="true" />
            <small id="mqttStatus" className="text-nowrap">{mqttStatus}</small>
          </span>
          <span className="status-chip">
            <i className="bi bi-clock-history" aria-hidden="true" />
            <small id="lastSeen" className="text-nowrap">
              {seen ? 'Lần đo cuối: ' + seen : LAST_SEEN_EMPTY}
            </small>
          </span>
        </div>
      </div>
    </header>
  );
}
