// Thông báo trình duyệt và tiếng bíp khi cảnh báo chuyển sang nguy hiểm.
// Chỉ chạy khi tab đang mở; đây không phải push từ server.

const NOTIFY_TITLE = 'Cảnh báo nguy hiểm - Tủ Rack Server';
const NOTIFY_TAG = 'rack-alert';
const NOTIFY_ICON = './icons/icon-192.png';

// Cảnh báo critical mà key chưa nằm trong prevKeys (các key critical của lần trước).
export function newCritical(prevKeys, alerts) {
  const prev = new Set(prevKeys || []);
  return (alerts || []).filter((a) => a.level === 'critical' && !prev.has(a.key));
}

export function notificationSupported() {
  return typeof window !== 'undefined' && typeof window.Notification === 'function';
}

export function showNotification(alerts) {
  try {
    if (!notificationSupported() || window.Notification.permission !== 'granted') return;
    // eslint-disable-next-line no-new
    new window.Notification(NOTIFY_TITLE, {
      body: alerts.map((a) => a.text).join('\n'),
      tag: NOTIFY_TAG,
      icon: NOTIFY_ICON,
    });
  } catch {
    // Một số trình duyệt di động không cho tạo Notification trực tiếp; bỏ qua.
  }
}

let audio = { Ctor: null, ctx: null };

function audioContext() {
  const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!Ctor) return null;
  if (audio.Ctor !== Ctor) audio = { Ctor, ctx: new Ctor() };
  return audio.ctx;
}

// Gọi trong lúc người dùng bấm (cho phép phát âm thanh về sau).
export function unlockAudio() {
  try {
    const ctx = audioContext();
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
  } catch {
    // Không có âm thanh thì thôi.
  }
}

export function beep() {
  try {
    const ctx = audioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {
    // Không có âm thanh thì thôi.
  }
}
