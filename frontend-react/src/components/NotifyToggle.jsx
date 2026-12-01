import { useState } from 'react';
import { notificationSupported, unlockAudio } from '../lib/notify.js';

const ICONS = {
  default: 'bi-bell',
  granted: 'bi-bell-fill',
  denied: 'bi-bell-slash',
};
const LABELS = {
  default: 'Bật thông báo',
  granted: 'Đã bật thông báo',
  denied: 'Thông báo bị chặn',
};

// Chỉ xin quyền khi người dùng bấm. Không có Notification API thì không hiện nút.
export default function NotifyToggle({ className = '' }) {
  const supported = notificationSupported();
  const [permission, setPermission] = useState(() => (supported ? window.Notification.permission : 'default'));
  if (!supported) return null;

  async function onClick() {
    unlockAudio();
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result || window.Notification.permission);
    } catch {
      setPermission(window.Notification.permission);
    }
  }

  return (
    <button
      id="notifyToggle"
      type="button"
      className={'btn btn-ghost btn-sm text-nowrap ' + className}
      disabled={permission !== 'default'}
      onClick={onClick}
    >
      <i className={'bi ' + (ICONS[permission] || ICONS.default)} aria-hidden="true" />
      <span className="btn-label">{LABELS[permission] || LABELS.default}</span>
    </button>
  );
}
