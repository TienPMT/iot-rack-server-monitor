import LiveStrip from '../components/LiveStrip.jsx';
import AlertBanner from '../components/AlertBanner.jsx';
import RulesCard from '../components/RulesCard.jsx';
import ControlCard from '../components/ControlCard.jsx';
import LastCommandCard from '../components/LastCommandCard.jsx';
import LatencyCard from '../components/LatencyCard.jsx';
import { useMonitor } from '../components/MonitorProvider.jsx';
import { modeBadgeFor } from '../lib/rules.js';

// Tab Điều khiển (chỉ admin): số đo trực tiếp, cấu hình quy tắc, gửi lệnh tay, độ trễ và lệnh gần nhất.
export default function ControlPage() {
  const { status, rules, loaded, loadFailed, setRules, reload, lastReading, postEvents, alerts } = useMonitor();
  return (
    <main id="controlPage" className="container-xl pt-3">
      <LiveStrip reading={lastReading} rules={rules} badge={status.badge} modeInfo={modeBadgeFor(rules)} />
      <AlertBanner alerts={alerts} />
      <div id="controlPanels" className="row g-3">
        <div className="col-12 col-xl-7">
          <RulesCard rules={rules} loaded={loaded} loadFailed={loadFailed} onSaved={setRules} />
        </div>
        <div className="col-12 col-xl-5">
          <ControlCard onConflict={reload} onConfirmed={(ev) => postEvents([ev])} />
        </div>
      </div>
      <div id="controlStats" className="row g-3">
        <div className="col-12 col-xl-6">
          <LastCommandCard />
        </div>
        <div className="col-12 col-xl-6">
          <LatencyCard />
        </div>
      </div>
    </main>
  );
}
