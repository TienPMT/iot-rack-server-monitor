export const TOKEN_KEY = 'token';
export const ROLE_KEY = 'role';

export function getToken() {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getRole() {
  const role = window.localStorage.getItem(ROLE_KEY);
  return role === 'admin' || role === 'user' ? role : null;
}

export function setSession(token, role) {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(ROLE_KEY, role);
}

export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(ROLE_KEY);
}

export function goToLogin() {
  window.location.hash = '#/login';
}
