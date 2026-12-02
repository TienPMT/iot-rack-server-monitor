import { getToken, clearSession, goToLogin } from './session.js';

let errorHandler = null;

export function setApiErrorHandler(fn) {
  errorHandler = fn;
}

export function getApiErrorHandler() {
  return errorHandler;
}

export async function apiFetch(path, options) {
  const opts = options || {};
  const method = opts.method || 'GET';
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;

  const init = { method, headers };
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }

  let res;
  try {
    res = await window.fetch(path, init);
  } catch (_) {
    if (errorHandler) errorHandler('danger', 'Không kết nối được máy chủ');
    return { status: 0, ok: false, data: null };
  }

  let data = null;
  try {
    const text = await res.text();
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = null;
  }

  if (res.status === 401) {
    clearSession();
    goToLogin();
    return { status: 401, ok: false, data };
  }
  if (res.status >= 500 && errorHandler) errorHandler('danger', 'Máy chủ gặp lỗi, thử lại sau');
  return { status: res.status, ok: res.ok, data };
}
