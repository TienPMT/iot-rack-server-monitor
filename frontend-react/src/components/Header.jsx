import ThemeToggle from './ThemeToggle.jsx';

export default function Header({ roleLabel, badge, modeInfo, mqttStatus, onLogout }) {
  return (
    <div className="d-flex flex-column flex-md-row justify-content-md-between align-items-start align-items-md-center gap-2 mb-4 border-bottom pb-2">
      <h2 className="page-title fs-4 fs-md-2 mb-0">Giám sát Tủ Rack Server - Node 01</h2>
      <div className="d-flex flex-wrap align-items-center gap-2 gap-md-3">
        <span id="deviceBadge" className={'badge text-nowrap ' + badge.cls}>{badge.text}</span>
        <span id="modeBadge" className={'badge text-nowrap ' + modeInfo.cls}>{modeInfo.text}</span>
        <small id="mqttStatus" className="text-muted text-nowrap">{mqttStatus}</small>
        <span id="userRole" className="text-muted text-nowrap">{roleLabel}</span>
        <ThemeToggle />
        <button id="logoutBtn" className="btn btn-outline-secondary btn-sm text-nowrap" onClick={onLogout}>
          Đăng xuất
        </button>
      </div>
    </div>
  );
}
