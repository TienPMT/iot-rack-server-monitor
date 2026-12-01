import { useEffect, useRef } from 'react';
import { newCritical, showNotification, beep } from '../lib/notify.js';

// Báo một lần khi có cảnh báo nguy hiểm mới (chuyển từ không có sang có), không báo lại theo từng gói tin.
export function useCriticalNotifier(alerts) {
  const prevRef = useRef([]);
  const criticals = alerts.filter((a) => a.level === 'critical');
  const signature = criticals.map((a) => a.key).join('|');

  useEffect(() => {
    const fresh = newCritical(prevRef.current, criticals);
    prevRef.current = criticals.map((a) => a.key);
    if (!fresh.length) return;
    showNotification(fresh);
    beep();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
