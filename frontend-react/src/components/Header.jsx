import ThemeToggle from './ThemeToggle.jsx';
import NotifyToggle from './NotifyToggle.jsx';

// Thanh trên cùng 56px: tên hệ thống bên trái; thông báo, giao diện, tài khoản bên phải.
// Trạng thái thiết bị/MQTT/chế độ/lần nhận cuối nằm ở StatusStrip bên dưới.
export default function Header({ roleLabel, onLogout }) {
  return (
    <header className="app-header">
      <div className="container-xl app-header-inner">
        <div className="d-flex align-items-center gap-2 min-w-0">
          <span className="app-mark" aria-hidden="true">
            <i className="bi bi-hdd-rack" />
          </span>
          <h1 className="app-title">Giám sát Tủ Rack Server - Node 01</h1>
        </div>
        <div className="d-flex align-items-center gap-1 flex-shrink-0">
          <span id="userRole" className="app-role text-nowrap d-none d-md-inline-flex">
            <i className="bi bi-person-circle me-1" aria-hidden="true" />
            {roleLabel}
          </span>
          <NotifyToggle />
          <ThemeToggle />
          <button id="logoutBtn" type="button" className="btn btn-ghost btn-sm text-nowrap" onClick={onLogout}>
            <i className="bi bi-box-arrow-right" aria-hidden="true" />
            <span className="btn-label">Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  );
}
