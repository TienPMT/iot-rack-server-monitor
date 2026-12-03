import { describe, it, expect } from 'vitest';
import { getSessionUserId } from '../src/lib/session.js';
import { fakeToken } from './helpers/token.js';

describe('getSessionUserId', () => {
  it('returns the userId from the token payload', () => {
    localStorage.setItem('token', fakeToken({ userId: 'a1', username: 'admin', role: 'admin' }));

    expect(getSessionUserId()).toBe('a1');
  });

  it('returns null without a token', () => {
    expect(getSessionUserId()).toBeNull();
  });

  it('returns null for a token that is not a JWT', () => {
    localStorage.setItem('token', 't');

    expect(getSessionUserId()).toBeNull();
  });

  it('returns null when the payload is not valid JSON', () => {
    localStorage.setItem('token', 'h.!!!.s');

    expect(getSessionUserId()).toBeNull();
  });

  it('returns null when the payload has no userId', () => {
    localStorage.setItem('token', fakeToken({ username: 'admin' }));

    expect(getSessionUserId()).toBeNull();
  });
});
