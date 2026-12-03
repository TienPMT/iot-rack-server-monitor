import StatusStrip from '../components/StatusStrip.jsx';
import MetricCards from '../components/MetricCards.jsx';
import HistoryPanel from '../components/HistoryPanel.jsx';
import EventBoard from '../components/EventBoard.jsx';
import LastCommandCard from '../components/LastCommandCard.jsx';
import AlertBanner from '../components/AlertBanner.jsx';
import { useMonitor } from '../components/MonitorProvider.jsx';
import { modeBadgeFor } from '../lib/rules.js';

const STALE_NOTE_TEXT = 'Số liệu hiển thị là lần đo cuối, chưa có cập nhật mới';

// Tổng quan chỉ để giám sát; cấu hình quy tắc, gửi lệnh và độ trễ nằm ở tab Điều khiển (admin).
export default function DashboardPage() {
  const { status, rules, lastReading, staleFlag, sessionEvents, statusText, alerts, lastSeenAt } = useMonitor();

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
          <LastCommandCard />
        </div>
      </div>
    </main>
  );
}
