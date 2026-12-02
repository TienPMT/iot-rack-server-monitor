export const THEME_KEY = 'theme';
export const THEMES = ['light', 'dark'];
// Bảng giờ tàu: mặc định sáng (đọc rõ dưới đèn phòng máy và trên màn chiếu); vẫn đổi sang tối được.
export const DEFAULT_THEME = 'light';

export function getStoredTheme() {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return THEMES.includes(v) ? v : DEFAULT_THEME;
  } catch (_) {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme) {
  document.documentElement.setAttribute('data-bs-theme', theme === 'dark' ? 'dark' : 'light');
}

export function storeTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (_) {
    /* localStorage không dùng được: bỏ qua, vẫn đổi giao diện trong phiên */
  }
}
