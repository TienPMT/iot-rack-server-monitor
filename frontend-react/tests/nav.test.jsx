import { describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';
import { NAV_ITEMS, NAV_LABEL } from '../src/lib/navigation.js';
import { mqttMock } from './helpers/mqttMock.js';

const ALL_LABELS = NAV_ITEMS.map((item) => item.label);
const [OVERVIEW, CONTROL, COMMANDS, USERS, AUDIT] = ALL_LABELS;
const byId = (id) => document.getElementById(id);

function setup(role, hash = '#/') {
  window.RACK_CONFIG = { mqttUrl: 'wss://example.test/mqtt', telemetryTopic: 'rack01/telemetry' };
  installFetch();
  return renderApp({ storage: { token: 't', role }, hash });
}

const nav = () => screen.getByRole('navigation', { name: NAV_LABEL });
const tabNames = () => within(nav()).getAllByRole('link').map((a) => a.textContent);

describe('navigation tabs', () => {
  it('shows the five tabs to admin in order', () => {
    setup('admin');

    expect(tabNames()).toEqual(ALL_LABELS);
  });

  it('shows only the overview tab to a user', () => {
    setup('user');

    expect(tabNames()).toEqual([OVERVIEW]);
  });

  it('each tab has a bootstrap icon hidden from screen readers', () => {
    setup('admin');

    for (const link of within(nav()).getAllByRole('link')) {
      expect(link.querySelector('.bi')).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('marks only the current tab active with aria-current="page"', () => {
    setup('admin', '#/users');

    const current = within(nav()).getByRole('link', { name: USERS });
    expect(current).toHaveClass('active');
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(within(nav()).getByRole('link', { name: OVERVIEW })).not.toHaveAttribute('aria-current');
  });

  it.each([
    [COMMANDS, 'commandHistoryCard', '#/commands'],
    [USERS, 'usersCard', '#/users'],
    [AUDIT, 'auditCard', '#/audit'],
  ])('clicking %s opens its page with only that card', async (label, cardId, hash) => {
    setup('admin');

    fireEvent.click(within(nav()).getByRole('link', { name: label }));

    await waitFor(() => expect(byId(cardId)).not.toBeNull());
    expect(window.location.hash).toBe(hash);
    expect(byId('statusStrip')).toBeNull();
  });

  it('clicking Tổng quan from an admin page returns to the dashboard', async () => {
    setup('admin', '#/audit');

    fireEvent.click(within(nav()).getByRole('link', { name: OVERVIEW }));

    await waitFor(() => expect(byId('statusStrip')).not.toBeNull());
    expect(byId('auditCard')).toBeNull();
  });

  it.each(['#/control', '#/commands', '#/users', '#/audit'])('redirects a user who deep-links %s to the overview', async (hash) => {
    setup('user', hash);

    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(byId('statusStrip')).not.toBeNull();
  });

  it('keeps header logout and theme toggle on admin pages', async () => {
    setup('admin', '#/commands');
    expect(byId('themeToggle')).not.toBeNull();

    fireEvent.click(byId('logoutBtn'));

    await waitFor(() => expect(window.location.hash).toBe('#/login'));
  });

  it('does not open MQTT on an admin page', () => {
    setup('admin', '#/users');

    expect(byId('usersCard')).not.toBeNull();
    expect(mqttMock.clients).toHaveLength(0);
  });
});
