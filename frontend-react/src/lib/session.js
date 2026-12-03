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

// userId trong payload JWT của phiên hiện tại (chỉ để ẩn thao tác trên dòng của chính mình,
// quyền thật do backend kiểm tra). Token hỏng hoặc thiếu userId -> null.
export function getSessionUserId() {
  const token = getToken();
  const payload = token ? token.split('.')[1] : null;
  if (!payload) return null;
  try {
    const json = window.atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const { userId } = JSON.parse(json);
    return typeof userId === 'string' && userId ? userId : null;
  } catch (_) {
    return null;
  }
}
