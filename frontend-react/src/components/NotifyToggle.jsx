import { useState } from 'react';
import { notificationSupported, unlockAudio } from '../lib/notify.js';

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
      className={'btn btn-outline-light btn-sm text-nowrap ' + className}
      disabled={permission !== 'default'}
      onClick={onClick}
    >
      {LABELS[permission] || LABELS.default}
    </button>
  );
}
