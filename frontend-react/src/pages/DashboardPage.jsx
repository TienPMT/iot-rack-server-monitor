import StatusStrip from '../components/StatusStrip.jsx';
import MetricCards from '../components/MetricCards.jsx';
import RulesCard from '../components/RulesCard.jsx';
import ControlCard from '../components/ControlCard.jsx';
import HistoryPanel from '../components/HistoryPanel.jsx';
import EventBoard from '../components/EventBoard.jsx';
import LatencyCard from '../components/LatencyCard.jsx';
import LastCommandCard from '../components/LastCommandCard.jsx';
import AlertBanner from '../components/AlertBanner.jsx';
import { useMonitor } from '../components/MonitorProvider.jsx';
import { getRole } from '../lib/session.js';
import { modeBadgeFor } from '../lib/rules.js';

const STALE_NOTE_TEXT = 'Số liệu hiển thị là lần đo cuối, chưa có cập nhật mới';

export default function DashboardPage() {
  const role = getRole();
  const { status, rules, loaded, loadFailed, setRules, reload, lastReading, staleFlag, sessionEvents, postEvents, statusText, alerts, lastSeenAt } =
    useMonitor();

  const isAdmin = role === 'admin';

  return (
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
        </div>
      )}
    </main>
  );
}
