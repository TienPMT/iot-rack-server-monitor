// Thông báo trình duyệt và tiếng bíp khi cảnh báo chuyển sang nguy hiểm.
// Chỉ chạy khi tab đang mở; đây không phải push từ server.

const NOTIFY_TITLE = 'Cảnh báo nguy hiểm - Tủ Rack Server';
const NOTIFY_TAG = 'rack-alert';
export const WARN_TITLE = 'Cảnh báo - Tủ Rack Server';
export const WARN_TAG = 'rack-warning';
const NOTIFY_ICON = './icons/icon-192.png';

// Cảnh báo critical mà key chưa nằm trong prevKeys (các key critical của lần trước).
export function newCritical(prevKeys, alerts) {
  const prev = new Set(prevKeys || []);
  return (alerts || []).filter((a) => a.level === 'critical' && !prev.has(a.key));
}

// Cảnh báo warn mà key chưa có ở bất kỳ mức nào lần trước (critical hạ về warn thì không báo lại).
export function newWarnings(prevKeys, alerts) {
  const prev = new Set(prevKeys || []);
  return (alerts || []).filter((a) => a.level === 'warn' && !prev.has(a.key));
}

export function notificationSupported() {
  return typeof window !== 'undefined' && typeof window.Notification === 'function';
}

// Chrome Android không cho `new Notification()`; phải đi qua service worker.
// Trả Promise<boolean>: true khi đã gửi thông báo.
export function showNotification(alerts, { title = NOTIFY_TITLE, tag = NOTIFY_TAG } = {}) {
  if (!notificationSupported() || window.Notification.permission !== 'granted') {
    return Promise.resolve(false);
  }
  const options = { body: alerts.map((a) => a.text).join('\n'), tag, icon: NOTIFY_ICON };

  function construct() {
    try {
      // eslint-disable-next-line no-new
      new window.Notification(title, options);
      return true;
    } catch (err) {
      console.warn('[notify] không tạo được Notification', err);
      return false;
    }
  }

  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null;
  // Không có service worker API: gọi đồng bộ như trước.
  if (!sw || typeof sw.getRegistration !== 'function') return Promise.resolve(construct());

  return Promise.resolve()
    .then(() => sw.getRegistration())
    .then((reg) => {
      if (reg && typeof reg.showNotification === 'function') {
        return Promise.resolve(reg.showNotification(title, options)).then(() => true);
      }
      return construct();
    })
    .catch((err) => {
      console.warn('[notify] không gửi được thông báo qua service worker', err);
      return false;
    });
}

let audio = { Ctor: null, ctx: null };

function audioContext() {
  const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!Ctor) return null;
  if (audio.Ctor !== Ctor) audio = { Ctor, ctx: new Ctor() };
  return audio.ctx;
}

// Gọi trong lúc người dùng thao tác (cho phép phát âm thanh về sau).
// Trả Promise<boolean>: true khi không có Web Audio hoặc context đã running.
export function unlockAudio() {
  try {
    const ctx = audioContext();
    if (!ctx || ctx.state === 'running' || typeof ctx.resume !== 'function') return Promise.resolve(true);
    // resume() gọi đồng bộ trong lúc đang xử lý thao tác của người dùng.
    return Promise.resolve(ctx.resume()).then(
      () => ctx.state === 'running',
      (err) => {
        console.warn('[notify] không mở khoá được âm thanh', err);
        return false;
      },
    );
  } catch (err) {
    console.warn('[notify] không mở khoá được âm thanh', err);
    return Promise.resolve(false);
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
