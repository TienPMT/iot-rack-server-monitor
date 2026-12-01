import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header.jsx';
import MetricCards from '../components/MetricCards.jsx';
import RulesCard from '../components/RulesCard.jsx';
import ControlCard from '../components/ControlCard.jsx';
import HistoryPanel from '../components/HistoryPanel.jsx';
import DeviceEvents from '../components/DeviceEvents.jsx';
import AlertBanner from '../components/AlertBanner.jsx';
import { useDeviceStatus } from '../hooks/useDeviceStatus.js';
import { useTelemetry } from '../hooks/useTelemetry.js';
import { useRules } from '../hooks/useRules.js';
import { getRole, clearSession } from '../lib/session.js';
import { isOfflineBadge } from '../lib/deviceBadge.js';
import { modeBadgeFor } from '../lib/rules.js';
import { pushRecent } from '../lib/insights.js';

const ROLE_LABELS = { admin: 'Quản trị viên', user: 'Người dùng' };
const STALE_NOTE_TEXT = 'Số liệu hiển thị là lần đo cuối, chưa có cập nhật mới';

export default function DashboardPage() {
  const navigate = useNavigate();
  const role = getRole();
  const status = useDeviceStatus();
  const { rules, loaded, loadFailed, setRules, reload } = useRules();
  const [lastReading, setLastReading] = useState(null);
  const [staleFlag, setStaleFlag] = useState(false);
  const [recent, setRecent] = useState([]);
  const seqRef = useRef(0);

  const { statusText } = useTelemetry({
    enabled: true,
    onReading: (reading) => {
      // seq tăng dần: hai lần đo giống hệt nhau vẫn là hai điểm trên biểu đồ.
      seqRef.current += 1;
      const at = Date.now();
      setLastReading({ ...reading, seq: seqRef.current, at });
      setRecent((list) => pushRecent(list, reading, at));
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

  const isAdmin = role === 'admin';
  // Lần đo cuối: gói MQTT mới nhất; chưa có thì dùng last_telemetry_at do backend ghi.
  const lastSeenAt = lastReading ? lastReading.at : status.data?.last_telemetry_at || null;

  return (
    <div className="bg-body-tertiary min-vh-100 pb-4 dashboard">
      <Header
        roleLabel={ROLE_LABELS[role] || ''}
        badge={status.badge}
        modeInfo={modeBadgeFor(rules)}
        mqttStatus={statusText}
        lastSeenAt={lastSeenAt}
        onLogout={onLogout}
      />
      <main className="container-xl">
        <AlertBanner reading={lastReading} rules={rules} />
        <MetricCards reading={lastReading} rules={rules} recent={recent} />
        <div
          id="staleNote"
          className={'small text-muted mb-3' + (staleFlag && lastReading ? '' : ' d-none')}
        >
          {STALE_NOTE_TEXT}
        </div>
        <HistoryPanel liveReading={lastReading} />
        {isAdmin ? (
          <div id="adminPanels" className="row g-3">
            <div className="col-12 col-xl-7">
              <RulesCard rules={rules} loaded={loaded} loadFailed={loadFailed} onSaved={setRules} />
            </div>
            <div className="col-12 col-xl-5">
              <ControlCard onConflict={reload} />
              <DeviceEvents events={status.data?.events} />
            </div>
          </div>
        ) : (
          <DeviceEvents events={status.data?.events} />
        )}
      </main>
    </div>
  );
}
