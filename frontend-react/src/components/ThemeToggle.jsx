import { useTheme } from './ThemeProvider.jsx';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      id="themeToggle"
      type="button"
      className={'btn btn-outline-secondary btn-sm text-nowrap ' + className}
      aria-pressed={dark}
      onClick={toggleTheme}
    >
      {dark ? 'Giao diện sáng' : 'Giao diện tối'}
    </button>
  );
}
