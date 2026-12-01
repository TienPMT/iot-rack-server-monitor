import { useTheme } from './ThemeProvider.jsx';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      id="themeToggle"
      type="button"
      className={'btn btn-ghost btn-sm text-nowrap ' + className}
      aria-pressed={dark}
      onClick={toggleTheme}
    >
      <i className={'bi ' + (dark ? 'bi-sun' : 'bi-moon')} aria-hidden="true" />
      <span className="btn-label">{dark ? 'Giao diện sáng' : 'Giao diện tối'}</span>
    </button>
  );
}
