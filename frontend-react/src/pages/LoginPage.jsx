import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { postJson } from '../lib/authApi.js';
import ThemeToggle from '../components/ThemeToggle.jsx';
import Footer from '../components/Footer.jsx';
import { getToken, setSession } from '../lib/session.js';
import {
  rateLimitMessage,
  retryAfterMinutes,
  validateLoginForm,
  validateRegisterForm,
} from '../lib/credentials.js';

const MSG_NETWORK = 'Không thể kết nối đến máy chủ';
const MSG_LOGIN_DEFAULT = 'Sai tài khoản hoặc mật khẩu';
const MSG_REGISTER_DEFAULT = 'Lỗi đăng ký';
const MSG_REGISTER_OK = 'Đã gửi đăng ký, chờ quản trị viên duyệt';
const MSG_BUSY = 'Đang xử lý...';
const HTTP_FORBIDDEN = 403;
const HTTP_TOO_MANY = 429;
// Login 403 (tài khoản chưa dùng được) -> câu cố định theo status, không dùng chữ của server.
const INACTIVE_LOGIN_TEXTS = {
  pending: 'Tài khoản đang chờ quản trị viên duyệt',
  disabled: 'Tài khoản đã bị khóa',
};

// Khối đầu của thẻ: dấu hiệu vuông giống thanh trên cùng của dashboard, tiêu đề và dòng phụ.
function AuthHead({ title, sub }) {
  return (
    <div className="auth-head">
      <span className="app-mark" aria-hidden="true">
        <i className="bi bi-hdd-rack" />
      </span>
      <div className="min-w-0">
        <h3 className="auth-title mb-0">{title}</h3>
        <small className="auth-sub">{sub}</small>
      </div>
    </div>
  );
}

function FieldError({ id, text }) {
  if (!text) return null;
  return (
    <div id={id} className="invalid-feedback d-block">
      {text}
    </div>
  );
}

// Thuộc tính a11y/class cho ô nhập có thể báo lỗi.
function fieldProps(errorId, text) {
  return text
    ? { className: 'form-control is-invalid', 'aria-invalid': 'true', 'aria-describedby': errorId }
    : { className: 'form-control' };
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [view, setView] = useState('login');
  const [loginError, setLoginError] = useState('');
  const [registerMsg, setRegisterMsg] = useState(null); // { cls, text }
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const busyRef = useRef(false); // chặn đồng bộ lần bấm thứ hai

  if (getToken()) return <Navigate to="/" replace />;

  async function onLogin(e) {
    e.preventDefault();
    if (busyRef.current) return;
    const errors = validateLoginForm({ username: loginUsername, password: loginPassword });
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    busyRef.current = true;
    setBusy(true);
    try {
      let res;
      try {
        res = await postJson('/login', { username: loginUsername, password: loginPassword });
      } catch (_) {
        setLoginError(MSG_NETWORK);
        return;
      }
      if (res.ok && res.data && res.data.token) {
        setSession(res.data.token, res.data.role);
        navigate('/');
      } else if (res.status === HTTP_TOO_MANY) {
        setLoginError(rateLimitMessage(retryAfterMinutes(res.retryAfter)));
      } else if (res.status === HTTP_FORBIDDEN && INACTIVE_LOGIN_TEXTS[res.data?.status]) {
        setLoginError(INACTIVE_LOGIN_TEXTS[res.data.status]);
      } else {
        setLoginError((res.data && res.data.message) || MSG_LOGIN_DEFAULT);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function onRegister(e) {
    e.preventDefault();
    if (busyRef.current) return;
    const errors = validateRegisterForm({ username: regUsername, password: regPassword, confirm: regConfirm });
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    busyRef.current = true;
    setBusy(true);
    try {
      let res;
      try {
        // Ép cứng role là 'user' khi gửi xuống Backend
        res = await postJson('/register', { username: regUsername, password: regPassword, role: 'user' });
      } catch (_) {
        setRegisterMsg({ cls: 'alert-danger', text: MSG_NETWORK });
        return;
      }
      if (res.ok) {
        // Tài khoản tự đăng ký phải chờ admin duyệt: không tự đăng nhập, giữ thông báo trên màn hình.
        setRegisterMsg({ cls: 'alert-success', text: MSG_REGISTER_OK });
        setRegUsername('');
        setRegPassword('');
        setRegConfirm('');
      } else {
        setRegisterMsg({ cls: 'alert-danger', text: (res.data && res.data.message) || MSG_REGISTER_DEFAULT });
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function switchView(next) {
    setFieldErrors({});
    setView(next);
  }

  return (
    <div className="auth-page">
      <div className="position-fixed top-0 end-0 p-3">
        <ThemeToggle />
      </div>
      {view === 'login' ? (
        <div className="auth-card" id="loginBox">
          <AuthHead title="Đăng Nhập Hệ Thống" sub="Giám sát Tủ Rack Server · Node 01" />
          {loginError && (
            <div id="loginError" className="alert alert-danger" role="alert">
              {loginError}
            </div>
          )}
          <form id="loginForm" onSubmit={onLogin} noValidate>
            <div className="mb-3">
              <label className="form-label" htmlFor="loginUsername">Tài khoản</label>
              <input
                type="text"
                id="loginUsername"
                {...fieldProps('loginUsernameError', fieldErrors.username)}
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
              />
              <FieldError id="loginUsernameError" text={fieldErrors.username} />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="loginPassword">Mật khẩu</label>
              <input
                type="password"
                id="loginPassword"
                {...fieldProps('loginPasswordError', fieldErrors.password)}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
              <FieldError id="loginPasswordError" text={fieldErrors.password} />
            </div>
            <button type="submit" className="btn btn-primary w-100" disabled={busy} aria-busy={busy}>
              {busy ? MSG_BUSY : 'Đăng Nhập'}
            </button>
            <div className="text-center mt-3">
              <a
                href="#"
                id="showRegister"
                onClick={(e) => {
                  e.preventDefault();
                  switchView('register');
                }}
              >
                Chưa có tài khoản? Đăng ký tại đây
              </a>
            </div>
          </form>
        </div>
      ) : (
        <div className="auth-card" id="registerBox">
          <AuthHead title="Tạo Tài Khoản Mới" sub="Tài khoản thường, chỉ xem số liệu" />
          {registerMsg && (
            <div
              id="registerMsg"
              className={'alert ' + registerMsg.cls}
              role={registerMsg.cls === 'alert-danger' ? 'alert' : 'status'}
            >
              {registerMsg.text}
            </div>
          )}
          <form id="registerForm" onSubmit={onRegister} noValidate>
            <div className="mb-3">
              <label className="form-label" htmlFor="regUsername">Tài khoản</label>
              <input
                type="text"
                id="regUsername"
                {...fieldProps('regUsernameError', fieldErrors.username)}
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
              />
              <FieldError id="regUsernameError" text={fieldErrors.username} />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="regPassword">Mật khẩu</label>
              <input
                type="password"
                id="regPassword"
                autoComplete="new-password"
                {...fieldProps('regPasswordError', fieldErrors.password)}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
              />
              <FieldError id="regPasswordError" text={fieldErrors.password} />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="regConfirm">Nhập lại mật khẩu</label>
              <input
                type="password"
                id="regConfirm"
                autoComplete="new-password"
                {...fieldProps('regConfirmError', fieldErrors.confirm)}
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
              />
              <FieldError id="regConfirmError" text={fieldErrors.confirm} />
            </div>
            <button type="submit" className="btn btn-success w-100" disabled={busy} aria-busy={busy}>
              {busy ? MSG_BUSY : 'Đăng Ký'}
            </button>
            <div className="text-center mt-3">
              <a
                href="#"
                id="showLogin"
                onClick={(e) => {
                  e.preventDefault();
                  switchView('login');
                }}
              >
                Quay lại Đăng nhập
              </a>
            </div>
          </form>
        </div>
      )}
      <Footer />
    </div>
  );
}
