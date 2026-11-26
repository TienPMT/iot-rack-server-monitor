import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header.jsx';
import MetricCards from '../components/MetricCards.jsx';
import RulesCard from '../components/RulesCard.jsx';
import ControlCard from '../components/ControlCard.jsx';
import HistoryPanel from '../components/HistoryPanel.jsx';
import DeviceEvents from '../components/DeviceEvents.jsx';
import { useDeviceStatus } from '../hooks/useDeviceStatus.js';
import { useTelemetry } from '../hooks/useTelemetry.js';
import { useRules } from '../hooks/useRules.js';
import { getRole, clearSession } from '../lib/session.js';
import { isOfflineBadge } from '../lib/deviceBadge.js';
import { modeBadgeFor } from '../lib/rules.js';

const ROLE_LABELS = { admin: 'Quản trị viên', user: 'Người dùng' };
const STALE_NOTE_TEXT = 'Số liệu hiển thị là lần đo cuối, chưa có cập nhật mới';

export default function DashboardPage() {
  const navigate = useNavigate();
  const role = getRole();
  const status = useDeviceStatus();
  const { rules, loaded, loadFailed, setRules, reload } = useRules();
  const [lastReading, setLastReading] = useState(null);
  const [staleFlag, setStaleFlag] = useState(false);
  const seqRef = useRef(0);

  const { statusText } = useTelemetry({
    enabled: true,
    onReading: (reading) => {
      // seq tăng dần: hai lần đo giống hệt nhau vẫn là hai điểm trên biểu đồ.
      seqRef.current += 1;
      setLastReading({ ...reading, seq: seqRef.current });
      setStaleFlag(false);
    },
    onDisconnect: () => setStaleFlag(true),
  });

  // Mỗi lần poll trả về một object status mới, nên badge offline lặp lại vẫn bật lại ghi chú.
  useEffect(() => {
    if (isOfflineBadge(status.badge)) setStaleFlag(true);
  }, [status]);

  function onLogout() {
    clearSession();
    navigate('/login');
  }

  return (
    <div className="bg-body-tertiary min-vh-100 pb-4">
      <div className="container pt-4">
        <Header
          roleLabel={ROLE_LABELS[role] || ''}
          badge={status.badge}
          modeInfo={modeBadgeFor(rules)}
          mqttStatus={statusText}
          onLogout={onLogout}
        />
        <MetricCards reading={lastReading} rules={rules} />
        <div
          id="staleNote"
          className={'small text-muted mb-3' + (staleFlag && lastReading ? '' : ' d-none')}
        >
          {STALE_NOTE_TEXT}
        </div>
        {role === 'admin' && (
          <RulesCard rules={rules} loaded={loaded} loadFailed={loadFailed} onSaved={setRules} />
        )}
        {role === 'admin' && <ControlCard onConflict={reload} />}
        <HistoryPanel liveReading={lastReading} />
        <DeviceEvents events={status.data?.events} />
      </div>
    </div>
  );
}
