import { describe, it, expect } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { chartState } from './helpers/chartMock.jsx';
import { THEME_KEY, getStoredTheme, applyTheme } from '../src/lib/theme.js';
import { buildChartOptions } from '../src/lib/chartSetup.js';

const attr = () => document.documentElement.getAttribute('data-bs-theme');

function setup(storage = { token: 't', role: 'user' }) {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', mqttUsername: 'u', mqttPassword: 'p', telemetryTopic: 'rack01/telemetry' };
  installFetch();
  return renderApp({ storage });
}

describe('theme', () => {
  // Bảng giờ tàu: mặc định sáng (phòng máy, màn chiếu); vẫn đổi sang tối được.
  it('default theme is light', () => {
    setup();
    expect(attr()).toBe('light');
  });

  it('toggle switches to dark and persists in localStorage theme', async () => {
    localStorage.setItem(THEME_KEY, 'light');
    setup();
    const toggle = screen.getByRole('button', { name: 'Giao diện tối' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(attr()).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    const pressed = screen.getByRole('button', { name: 'Giao diện sáng' });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(pressed);
    expect(attr()).toBe('light');
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
  });

  it('toggle is also on the login page', async () => {
    setup({});
    expect(screen.getByRole('button', { name: 'Giao diện tối' })).toBeInTheDocument();
  });

  it('stored dark theme applied on start', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    applyTheme(getStoredTheme());
    expect(attr()).toBe('dark');
    setup();
    expect(attr()).toBe('dark');
    expect(screen.getByRole('button', { name: 'Giao diện sáng' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('invalid stored value falls back to the default (light)', () => {
    localStorage.setItem(THEME_KEY, 'purple');
    expect(getStoredTheme()).toBe('light');
    applyTheme(getStoredTheme());
    expect(attr()).toBe('light');
  });
});

describe('chart theme colours', () => {
  it('buildChartOptions takes grid from the border token and ticks from the muted token of each theme', () => {
    const light = buildChartOptions('light');
    const dark = buildChartOptions('dark');
    expect(light.scales.y.ticks.color).toBe('#525252');
    expect(light.scales.y.grid.color).toBe('#e5e5e5');
    expect(light.scales.x.ticks.font.family).toBe("'Inter', system-ui, sans-serif");
    expect(dark.scales.y.ticks.color).toBe('#9fa7b3');
    expect(dark.scales.y.grid.color).toBe('#2c3235');
    expect(dark.scales.y1.ticks.color).toBe('#9fa7b3');
    expect(dark.scales.y1.grid.drawOnChartArea).toBe(false);
    expect(dark.scales.x.ticks.color).toBe('#9fa7b3');
    expect(dark.scales.x.grid.color).toBe('#2c3235');
  });

  it('chart re-renders with dark options when toggled', async () => {
    localStorage.setItem(THEME_KEY, 'light');
    setup();
    expect(chartState.props.options.scales.y.ticks.color).toBe('#525252');
    await userEvent.click(screen.getByRole('button', { name: 'Giao diện tối' }));
    expect(chartState.props.options.scales.y.ticks.color).toBe('#9fa7b3');
  });
});
