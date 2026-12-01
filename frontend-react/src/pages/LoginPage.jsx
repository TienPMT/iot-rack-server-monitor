import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { postJson } from '../lib/authApi.js';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { getToken, setSession } from '../lib/session.js';

const MSG_RATE_LIMIT = 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.';
const MSG_NETWORK = 'Không thể kết nối đến máy chủ';
const MSG_LOGIN_DEFAULT = 'Sai tài khoản hoặc mật khẩu';
const MSG_REGISTER_DEFAULT = 'Lỗi đăng ký';
const MSG_REGISTER_OK = 'Đăng ký thành công! Đang chuyển về đăng nhập...';
const REGISTER_REDIRECT_MS = 1500;

export default function LoginPage() {
  const navigate = useNavigate();
  const [view, setView] = useState('login');
  const [loginError, setLoginError] = useState('');
  const [registerMsg, setRegisterMsg] = useState(null); // { cls, text }
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const timerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  if (getToken()) return <Navigate to="/" replace />;

  async function onLogin(e) {
    e.preventDefault();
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
    } else if (res.status === 429) {
      setLoginError(MSG_RATE_LIMIT);
    } else {
      setLoginError((res.data && res.data.message) || MSG_LOGIN_DEFAULT);
    }
  }

  async function onRegister(e) {
    e.preventDefault();
    let res;
    try {
      // Ép cứng role là 'user' khi gửi xuống Backend
      res = await postJson('/register', { username: regUsername, password: regPassword, role: 'user' });
    } catch (_) {
      setRegisterMsg({ cls: 'alert-danger', text: MSG_NETWORK });
      return;
    }
    if (res.ok) {
      setRegisterMsg({ cls: 'alert-success', text: MSG_REGISTER_OK });
      timerRef.current = window.setTimeout(() => {
        setView('login');
        setRegisterMsg(null);
      }, REGISTER_REDIRECT_MS);
    } else {
      setRegisterMsg({ cls: 'alert-danger', text: (res.data && res.data.message) || MSG_REGISTER_DEFAULT });
    }
  }

  return (
    <div className="auth-page">
      <div className="position-fixed top-0 end-0 p-3">
        <ThemeToggle />
      </div>
      {view === 'login' ? (
        <div className="auth-card" id="loginBox">
          <div className="auth-plate">
            <h3 className="mb-0">Đăng Nhập Hệ Thống</h3>
            <small>Giám sát Tủ Rack Server · Node 01</small>
          </div>
          {loginError && (
            <div id="loginError" className="alert alert-danger">
              {loginError}
            </div>
          )}
          <form id="loginForm" onSubmit={onLogin}>
            <div className="mb-3">
              <label className="form-label" htmlFor="loginUsername">Tài khoản</label>
              <input
                type="text"
                id="loginUsername"
                className="form-control"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
              />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="loginPassword">Mật khẩu</label>
              <input
                type="password"
                id="loginPassword"
                className="form-control"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary w-100">Đăng Nhập</button>
            <div className="text-center mt-3">
              <a
                href="#"
                id="showRegister"
                onClick={(e) => {
                  e.preventDefault();
                  setView('register');
                }}
              >
                Chưa có tài khoản? Đăng ký tại đây
              </a>
            </div>
          </form>
        </div>
      ) : (
        <div className="auth-card" id="registerBox">
          <div className="auth-plate">
            <h3 className="mb-0">Tạo Tài Khoản Mới</h3>
            <small>Tài khoản thường, chỉ xem số liệu</small>
          </div>
          {registerMsg && (
            <div id="registerMsg" className={'alert ' + registerMsg.cls}>
              {registerMsg.text}
            </div>
          )}
          <form id="registerForm" onSubmit={onRegister}>
            <div className="mb-3">
              <label className="form-label" htmlFor="regUsername">Tài khoản</label>
              <input
                type="text"
                id="regUsername"
                className="form-control"
                required
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
              />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="regPassword">Mật khẩu</label>
              <input
                type="password"
                id="regPassword"
                className="form-control"
                required
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-success w-100">Đăng Ký</button>
            <div className="text-center mt-3">
              <a
                href="#"
                id="showLogin"
                onClick={(e) => {
                  e.preventDefault();
                  setView('login');
                }}
              >
                Quay lại Đăng nhập
              </a>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
