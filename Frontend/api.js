(function () {
  'use strict';

  var LOGIN_URL = 'login.html';

  function getToken() {
    return window.localStorage.getItem('token');
  }

  function getRole() {
    var role = window.localStorage.getItem('role');
    return role === 'admin' || role === 'user' ? role : null;
  }

  function clearSession() {
    window.localStorage.removeItem('token');
    window.localStorage.removeItem('role');
  }

  function navigate(url) {
    if (typeof window.RACK_NAVIGATE === 'function') {
      window.RACK_NAVIGATE(url);
    } else {
      window.location.assign(url);
    }
  }

  function requireLogin() {
    if (!getToken()) {
      navigate(LOGIN_URL);
      return false;
    }
    return true;
  }

  async function apiFetch(path, options) {
    var opts = options || {};
    var method = opts.method || 'GET';
    var headers = {};
    var token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    var init = { method: method, headers: headers };
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }

    var res;
    try {
      res = await window.fetch(path, init);
    } catch (_) {
      return { status: 0, ok: false, data: null };
    }

    var data = null;
    try {
      var text = await res.text();
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = null;
    }

    if (res.status === 401) {
      clearSession();
      navigate(LOGIN_URL);
      return { status: 401, ok: false, data: data };
    }
    return { status: res.status, ok: res.ok, data: data };
  }

  window.RackApi = {
    getToken: getToken,
    getRole: getRole,
    clearSession: clearSession,
    navigate: navigate,
    requireLogin: requireLogin,
    apiFetch: apiFetch,
  };
})();
