import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { waitFor } from '@testing-library/react';
import { installFetch } from './helpers/fetchMock.js';
import { renderApp } from './helpers/renderApp.jsx';

const ROOT = resolve(__dirname, '..');

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

const srcFiles = listFiles(join(ROOT, 'src'));
const allSource = [...srcFiles, join(ROOT, 'index.html')]
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');

describe('static checks', () => {
  it('no fake data leftovers in src', () => {
    expect(allSource).not.toMatch(/generateFakeData|toggleDevice|Mock data|Math\.random\(\)\s*\*/);
  });

  it('no hard-coded credentials in src', () => {
    expect(allSource).not.toMatch(/mqttPassword\s*:\s*['"]/);
    expect(allSource).not.toMatch(/broker\.emqx\.io/);
  });

  it('index.html has viewport meta', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).toMatch(/<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1"/);
  });
});

describe('responsive layout', () => {
  function renderDashboard() {
    installFetch();
    return renderApp({ storage: { token: 't', role: 'admin' } });
  }

  it('chart height from .chart-box class, no inline height', async () => {
    renderDashboard();
    await waitFor(() => expect(document.querySelector('.chart-box')).not.toBeNull());
    const box = document.querySelector('.chart-box');
    expect(box.style.height).toBe('');
    expect(document.getElementById('historyChart') || box.querySelector('canvas')).not.toBeNull();
    expect(box.querySelector('canvas').style.height).toBe('');
  });

  it('header status group wraps', async () => {
    renderDashboard();
    await waitFor(() => expect(document.getElementById('deviceBadge')).not.toBeNull());
    const group = document.getElementById('deviceBadge').parentElement;
    expect(group).toHaveClass('flex-wrap');
  });

  it('dashboard uses bg-body-tertiary wrapper instead of bg-light on body', async () => {
    renderDashboard();
    await waitFor(() => expect(document.getElementById('deviceBadge')).not.toBeNull());
    const wrapper = document.querySelector('.bg-body-tertiary');
    expect(wrapper).not.toBeNull();
    expect(wrapper.querySelector('#deviceBadge')).not.toBeNull();
    expect(document.body).not.toHaveClass('bg-light');
    expect(document.querySelector('.bg-light')).toBeNull();
  });
});
