import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import {
  USERNAME_MIN,
  USERNAME_MAX,
  PASSWORD_MIN,
  validateLoginForm,
  validateRegisterForm,
  retryAfterMinutes,
  rateLimitMessage,
} from '../src/lib/credentials.js';

const backend = createRequire(import.meta.url)('../../Backend/utils/credentialValidator.js');

describe('credentials', () => {
  it('constants match backend', () => {
    expect(USERNAME_MIN).toBe(backend.USERNAME_MIN);
    expect(USERNAME_MAX).toBe(backend.USERNAME_MAX);
    expect(PASSWORD_MIN).toBe(backend.PASSWORD_MIN);
  });

  it.each([
    ['ab', '12345678'],
    ['a'.repeat(33), '12345678'],
    ['abc', '1234567'],
  ])('register messages equal backend messages (%s, %s)', (username, password) => {
    const errors = validateRegisterForm({ username, password, confirm: password });
    const first = errors.username || errors.password;
    expect(first).toBe(backend.validateRegistration({ username, password }));
  });

  it('boundaries pass', () => {
    expect(validateRegisterForm({ username: 'abc', password: '12345678', confirm: '12345678' })).toEqual({});
    expect(validateRegisterForm({ username: 'a'.repeat(32), password: '12345678', confirm: '12345678' })).toEqual({});
  });

  it('confirm mismatch', () => {
    const e = validateRegisterForm({ username: 'abc', password: '12345678', confirm: '1234567x' });
    expect(e.confirm).toBe('Mật khẩu nhập lại không khớp');
  });

  it('login only requires non-empty', () => {
    expect(validateLoginForm({ username: 'admin', password: 'pw' })).toEqual({});
    expect(validateLoginForm({ username: '', password: '' })).toEqual({
      username: 'Vui lòng nhập tài khoản',
      password: 'Vui lòng nhập mật khẩu',
    });
  });

  it('retryAfterMinutes', () => {
    expect(retryAfterMinutes('600')).toBe(10);
    expect(retryAfterMinutes('61')).toBe(2);
    expect(retryAfterMinutes('30')).toBe(1);
    expect(retryAfterMinutes(null)).toBeNull();
    expect(retryAfterMinutes('abc')).toBeNull();
    expect(retryAfterMinutes('0')).toBeNull();
  });

  it('rateLimitMessage', () => {
    expect(rateLimitMessage(10)).toBe('Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 10 phút.');
    expect(rateLimitMessage(null)).toBe('Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau.');
  });
});
