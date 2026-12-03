import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header.jsx';
import StatusStrip from '../components/StatusStrip.jsx';
import MetricCards from '../components/MetricCards.jsx';
import RulesCard from '../components/RulesCard.jsx';
import ControlCard from '../components/ControlCard.jsx';
import HistoryPanel from '../components/HistoryPanel.jsx';
import EventBoard from '../components/EventBoard.jsx';
import LatencyCard from '../components/LatencyCard.jsx';
import LastCommandCard from '../components/LastCommandCard.jsx';
import CommandHistoryCard from '../components/CommandHistoryCard.jsx';
import UserManagementCard from '../components/UserManagementCard.jsx';
import AuditLogCard from '../components/AuditLogCard.jsx';
import AlertBanner from '../components/AlertBanner.jsx';
import Footer from '../components/Footer.jsx';
import { useDeviceStatus } from '../hooks/useDeviceStatus.js';
import { useTelemetry } from '../hooks/useTelemetry.js';
import { useRules } from '../hooks/useRules.js';
import { useCriticalNotifier } from '../hooks/useCriticalNotifier.js';
import { getRole, clearSession } from '../lib/session.js';
import { isOfflineBadge, deviceAlertState } from '../lib/deviceBadge.js';
import { modeBadgeFor } from '../lib/rules.js';
import { alertsFor } from '../lib/insights.js';
import { alertOnsets } from '../lib/board.js';

const ROLE_LABELS = { admin: 'Quản trị viên', user: 'Người dùng' };
const STALE_NOTE_TEXT = 'Số liệu hiển thị là lần đo cuối, chưa có cập nhật mới';

export default function DashboardPage() {
  const navigate = useNavigate();
  const role = getRole();
  const status = useDeviceStatus();
  const { rules, loaded, loadFailed, setRules, reload } = useRules();
  const [lastReading, setLastReading] = useState(null);
  const [staleFlag, setStaleFlag] = useState(false);
  const [sessionEvents, setSessionEvents] = useState([]);
  const seqRef = useRef(0);
  const alertKeysRef = useRef([]);
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  const postEvents = (list) => {
    if (list.length) setSessionEvents((prev) => [...list, ...prev].slice(0, 50));
  };

  const { statusText } = useTelemetry({
    enabled: true,
    onReading: (reading) => {
      // seq tăng dần: hai lần đo giống hệt nhau vẫn là hai điểm trên biểu đồ.
      seqRef.current += 1;
      const at = Date.now();
      setLastReading({ ...reading, seq: seqRef.current, at });
      // Cảnh báo vừa bắt đầu (so với lần đo trước) được đưa lên bảng sự kiện, mỗi lần một dòng.
      const alerts = alertsFor(reading, rulesRef.current);
      postEvents(alertOnsets(alertKeysRef.current, alerts, at));
      alertKeysRef.current = alerts.map((a) => a.key);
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

  // Banner và thông báo gộp cả số đo, ngưỡng lẫn trạng thái thiết bị (offline/mất dữ liệu).
  const alerts = alertsFor(lastReading, rules, deviceAlertState(status.data));
  useCriticalNotifier(alerts);

  const isAdmin = role === 'admin';
  // Lần đo cuối: gói MQTT mới nhất; chưa có thì dùng last_telemetry_at do backend ghi.
  const lastSeenAt = lastReading ? lastReading.at : status.data?.last_telemetry_at || null;

  return (
    <div className="bg-body-tertiary min-vh-100 pb-4 dashboard">
      <Header roleLabel={ROLE_LABELS[role] || ''} onLogout={onLogout} />
      <main className="container-xl pt-3">
        <StatusStrip
          badge={status.badge}
          modeInfo={modeBadgeFor(rules)}
          mqttStatus={statusText}
          lastSeenAt={lastSeenAt}
        />
        <AlertBanner alerts={alerts} />
        <div className="row g-3">
          <div className="col-12 col-xl-8">
            <MetricCards reading={lastReading} rules={rules} />
            <div
              id="staleNote"
              className={'small text-muted mb-3' + (staleFlag && lastReading ? '' : ' d-none')}
            >
              {STALE_NOTE_TEXT}
            </div>
            <HistoryPanel liveReading={lastReading} rules={rules} />
          </div>
          <div className="col-12 col-xl-4">
            <EventBoard deviceEvents={status.data?.events} sessionEvents={sessionEvents} />
            <LatencyCard />
            <LastCommandCard />
          </div>
        </div>
        {isAdmin && (
          <div id="adminPanels" className="row g-3">
            <div className="col-12 col-xl-7">
              <RulesCard rules={rules} loaded={loaded} loadFailed={loadFailed} onSaved={setRules} />
            </div>
            <div className="col-12 col-xl-5">
              <ControlCard onConflict={reload} onConfirmed={(ev) => postEvents([ev])} />
            </div>
            <div className="col-12">
              <CommandHistoryCard />
            </div>
            <div className="col-12">
              <UserManagementCard />
            </div>
            <div className="col-12">
              <AuditLogCard />
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
