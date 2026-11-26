export const THEME_KEY = 'theme';
export const THEMES = ['light', 'dark'];

export function getStoredTheme() {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return THEMES.includes(v) ? v : 'light';
  } catch (_) {
    return 'light';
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
