import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import { pickDeviceBadge, DEVICE_BADGE_UNKNOWN } from '../lib/deviceBadge.js';

export const DEVICE_POLL_MS = 15000;
export const DEVICE_BADGE_LOADING = { text: 'Đang tải...', cls: 'bg-secondary' };

export function useDeviceStatus() {
  const [state, setState] = useState({ badge: DEVICE_BADGE_LOADING, data: null });

  useEffect(() => {
    let alive = true;
    async function refresh() {
      const res = await apiFetch('/api/device/status');
      if (!alive) return;
      setState({
        badge: res.ok ? pickDeviceBadge(res.data) : DEVICE_BADGE_UNKNOWN,
        data: res.ok ? res.data : null,
      });
    }
    refresh();
    const id = window.setInterval(refresh, DEVICE_POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return state;
}
