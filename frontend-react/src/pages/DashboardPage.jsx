import { useNavigate } from 'react-router-dom';
import Header from '../components/Header.jsx';
import { useDeviceStatus } from '../hooks/useDeviceStatus.js';
import { getRole, clearSession } from '../lib/session.js';
import { MODE_BADGE_UNKNOWN } from '../lib/rules.js';

const ROLE_LABELS = { admin: 'Quản trị viên', user: 'Người dùng' };

export default function DashboardPage() {
  const navigate = useNavigate();
  const role = getRole();
  const { badge } = useDeviceStatus();

  function onLogout() {
    clearSession();
    navigate('/login');
  }

  return (
    <div className="container mt-4">
      <Header
        roleLabel={ROLE_LABELS[role] || ''}
        badge={badge}
        modeInfo={MODE_BADGE_UNKNOWN}
        mqttStatus=""
        onLogout={onLogout}
      />
    </div>
  );
}
