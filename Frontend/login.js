(function () {
  'use strict';

  var API_URL = '/api';
  var MSG_RATE_LIMIT = 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.';
  var MSG_NETWORK = 'Không thể kết nối đến máy chủ';
  var MSG_LOGIN_DEFAULT = 'Sai tài khoản hoặc mật khẩu';
  var MSG_REGISTER_PENDING = 'Đã gửi đăng ký, chờ quản trị viên duyệt rồi mới đăng nhập được.';
  var MSG_REGISTER_DEFAULT = 'Lỗi đăng ký';

  function $(id) {
    return document.getElementById(id);
  }

  function toggleView(showId, hideId) {
    $(hideId).classList.add('hidden');
    $(showId).classList.remove('hidden');
  }

  async function postJson(path, body) {
    var res = await window.fetch(API_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    var data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    return { status: res.status, ok: res.ok, data: data };
  }

  function showLoginError(message) {
    var box = $('loginError');
    box.textContent = message;
    box.classList.remove('hidden');
  }

  async function onLogin(e) {
    e.preventDefault();
    var username = $('loginUsername').value;
    var password = $('loginPassword').value;

    var res;
    try {
      res = await postJson('/login', { username: username, password: password });
    } catch (_) {
      showLoginError(MSG_NETWORK);
      return;
    }

    if (res.ok && res.data && res.data.token) {
      window.localStorage.setItem('token', res.data.token);
      window.localStorage.setItem('role', res.data.role);
      window.RackApi.navigate('index.html');
    } else if (res.status === 429) {
      showLoginError(MSG_RATE_LIMIT);
    } else {
      showLoginError((res.data && res.data.message) || MSG_LOGIN_DEFAULT);
    }
  }

  async function onRegister(e) {
    e.preventDefault();
    var username = $('regUsername').value;
    var password = $('regPassword').value;
    var msgBox = $('registerMsg');

    function show(cls, message) {
      msgBox.classList.remove('hidden', 'alert-success', 'alert-danger');
      msgBox.classList.add(cls);
      msgBox.textContent = message;
    }

    var res;
    try {
      // Ép cứng role là 'user' khi gửi xuống Backend
      res = await postJson('/register', { username: username, password: password, role: 'user' });
    } catch (_) {
      show('alert-danger', MSG_NETWORK);
      return;
    }

    if (res.ok) {
      // Tài khoản tự đăng ký ở trạng thái chờ duyệt, chưa đăng nhập được ngay.
      show('alert-success', MSG_REGISTER_PENDING);
      window.setTimeout(function () {
        toggleView('loginBox', 'registerBox');
        msgBox.classList.add('hidden');
      }, 1500);
    } else {
      show('alert-danger', (res.data && res.data.message) || MSG_REGISTER_DEFAULT);
    }
  }

  function init() {
    if (window.RackApi.getToken()) {
      window.RackApi.navigate('index.html');
      return;
    }
    $('loginForm').addEventListener('submit', onLogin);
    $('registerForm').addEventListener('submit', onRegister);
    $('showRegister').addEventListener('click', function (e) {
      e.preventDefault();
      toggleView('registerBox', 'loginBox');
    });
    $('showLogin').addEventListener('click', function (e) {
      e.preventDefault();
      toggleView('loginBox', 'registerBox');
    });
  }

  init();
})();
