import { useEffect, useRef } from 'react';
import { newCritical, newWarnings, showNotification, beep, WARN_TITLE, WARN_TAG } from '../lib/notify.js';

// Báo một lần khi có cảnh báo mới, không báo lại theo từng gói tin.
// Critical: thông báo kèm tiếng bíp. Warn: chỉ thông báo, không bíp.
export function useCriticalNotifier(alerts) {
  const prevCriticalRef = useRef([]);
  const prevAllRef = useRef([]);
  const signature = alerts.map((a) => `${a.level}:${a.key}`).join('|');

  useEffect(() => {
    const freshCritical = newCritical(prevCriticalRef.current, alerts);
    const freshWarn = newWarnings(prevAllRef.current, alerts);
    prevCriticalRef.current = alerts.filter((a) => a.level === 'critical').map((a) => a.key);
    prevAllRef.current = alerts.map((a) => a.key);
    if (freshCritical.length) {
      showNotification(freshCritical);
      beep();
    }
    if (freshWarn.length) showNotification(freshWarn, { title: WARN_TITLE, tag: WARN_TAG });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
