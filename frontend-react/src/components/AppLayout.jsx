import { Outlet, useNavigate } from 'react-router-dom';
import Header from './Header.jsx';
import NavTabs from './NavTabs.jsx';
import Footer from './Footer.jsx';
import { getRole, clearSession } from '../lib/session.js';
import { navItemsFor } from '../lib/navigation.js';

const ROLE_LABELS = { admin: 'Quản trị viên', user: 'Người dùng' };

// Khung chung cho mọi trang sau khi đăng nhập: header (đăng xuất, giao diện), tab điều hướng, footer.
export default function AppLayout() {
  const navigate = useNavigate();
  const role = getRole();

  function onLogout() {
    clearSession();
    navigate('/login');
  }

  return (
    <div className="bg-body-tertiary min-vh-100 pb-4 dashboard">
      <Header roleLabel={ROLE_LABELS[role] || ''} onLogout={onLogout} />
      <NavTabs items={navItemsFor(role)} />
      <Outlet />
      <Footer />
    </div>
  );
}
