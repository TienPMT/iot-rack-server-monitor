// Đăng ký service worker, chỉ ở bản production và sau khi trang tải xong. Mọi lỗi đều bị nuốt:
// PWA chỉ là phần thêm, không được làm hỏng ứng dụng (cần HTTPS hoặc localhost mới chạy).
export function registerServiceWorker({
  nav = typeof navigator === 'undefined' ? undefined : navigator,
  env = import.meta.env,
  win = typeof window === 'undefined' ? undefined : window,
} = {}) {
  if (!env?.PROD || !nav?.serviceWorker?.register || !win?.addEventListener) return;
  win.addEventListener('load', () => {
    try {
      Promise.resolve(nav.serviceWorker.register('./sw.js', { scope: './' })).catch(() => {});
    } catch {
      // bỏ qua
    }
  });
}
