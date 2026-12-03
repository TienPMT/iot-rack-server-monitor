import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, renderHook } from '@testing-library/react';
import { unlockAudio } from '../src/lib/notify.js';
import { useAudioUnlock, UNLOCK_EVENTS } from '../src/hooks/useAudioUnlock.js';

// AudioContext giả: bắt đầu ở trạng thái suspended; resume() chuyển sang running (trừ khi stays = true).
function stubAudio({ stays = false, reject = false } = {}) {
  const made = { ctx: null };
  class FakeAudioContext {
    constructor() {
      made.ctx = this;
      this.state = 'suspended';
      this.resume = vi.fn(async () => {
        if (reject) throw new Error('resume refused');
        if (!stays) this.state = 'running';
      });
    }
  }
  window.AudioContext = FakeAudioContext;
  return made;
}

const flush = () => act(async () => {});

afterEach(() => {
  delete window.AudioContext;
  delete window.webkitAudioContext;
});

describe('unlockAudio', () => {
  it('resumes a suspended context and resolves true once running', async () => {
    const made = stubAudio();
    await expect(unlockAudio()).resolves.toBe(true);
    expect(made.ctx.resume).toHaveBeenCalledTimes(1);
  });

  it('resolves false while the context stays suspended', async () => {
    stubAudio({ stays: true });
    await expect(unlockAudio()).resolves.toBe(false);
  });

  it('resolves true without Web Audio', async () => {
    await expect(unlockAudio()).resolves.toBe(true);
  });

  it('resolves false and warns when resume rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubAudio({ reject: true });
    await expect(unlockAudio()).resolves.toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('[notify]');
  });
});

describe('useAudioUnlock', () => {
  it('listens for pointerdown, pointerup, touchend and keydown', () => {
    expect(UNLOCK_EVENTS).toEqual(['pointerdown', 'pointerup', 'touchend', 'keydown']);
  });

  it('first pointerdown resumes the context and removes the listeners', async () => {
    const made = stubAudio();
    renderHook(() => useAudioUnlock());
    fireEvent.pointerDown(document.body);
    await flush();
    expect(made.ctx.resume).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(document.body);
    fireEvent.keyDown(document.body, { key: 'a' });
    await flush();
    expect(made.ctx.resume).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['pointerup', (el) => fireEvent.pointerUp(el)],
    ['touchend', (el) => fireEvent.touchEnd(el)],
    ['keydown', (el) => fireEvent.keyDown(el, { key: 'Enter' })],
  ])('%s also unlocks', async (_name, fire) => {
    const made = stubAudio();
    renderHook(() => useAudioUnlock());
    fire(document.body);
    await flush();
    expect(made.ctx.resume).toHaveBeenCalledTimes(1);
  });

  it('keeps listening while the context is still suspended', async () => {
    const made = stubAudio({ stays: true });
    renderHook(() => useAudioUnlock());
    fireEvent.pointerDown(document.body);
    await flush();
    fireEvent.pointerUp(document.body);
    await flush();
    expect(made.ctx.resume).toHaveBeenCalledTimes(2);
  });

  it('without Web Audio removes the listeners and does not throw', async () => {
    renderHook(() => useAudioUnlock());
    expect(() => fireEvent.pointerDown(document.body)).not.toThrow();
    await flush();
    const made = stubAudio();
    fireEvent.pointerDown(document.body);
    await flush();
    expect(made.ctx).toBeNull();
  });

  it('unmount removes the listeners', async () => {
    const made = stubAudio();
    const { unmount } = renderHook(() => useAudioUnlock());
    unmount();
    fireEvent.pointerDown(document.body);
    await flush();
    expect(made.ctx).toBeNull();
  });
});
