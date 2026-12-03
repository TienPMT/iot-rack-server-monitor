import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useDeviceStatus } from '../hooks/useDeviceStatus.js';
import { useTelemetry } from '../hooks/useTelemetry.js';
import { useRules } from '../hooks/useRules.js';
import { useCriticalNotifier } from '../hooks/useCriticalNotifier.js';
import { isOfflineBadge, deviceAlertState } from '../lib/deviceBadge.js';
import { alertsFor } from '../lib/insights.js';
import { alertOnsets } from '../lib/board.js';

const MonitorContext = createContext(null);

// Dữ liệu giám sát dùng chung cho Tổng quan và Điều khiển: chỉ một kết nối MQTT, một vòng poll trạng thái, một bộ ngưỡng.
export default function MonitorProvider({ children }) {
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

  // Banner và thông báo gộp cả số đo, ngưỡng lẫn trạng thái thiết bị (offline/mất dữ liệu).
  const alerts = alertsFor(lastReading, rules, deviceAlertState(status.data));
  useCriticalNotifier(alerts);

  // Lần đo cuối: gói MQTT mới nhất; chưa có thì dùng last_telemetry_at do backend ghi.
  const lastSeenAt = lastReading ? lastReading.at : status.data?.last_telemetry_at || null;

  const value = {
    status,
    rules,
    loaded,
    loadFailed,
    setRules,
    reload,
    lastReading,
    staleFlag,
    sessionEvents,
    postEvents,
    statusText,
    alerts,
    lastSeenAt,
  };
  return <MonitorContext.Provider value={value}>{children}</MonitorContext.Provider>;
}

export function useMonitor() {
  const ctx = useContext(MonitorContext);
  if (!ctx) throw new Error('useMonitor must be used inside MonitorProvider');
  return ctx;
}
