import { useRef, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import { getSessionUserId } from '../lib/session.js';
import { usePagedList } from '../hooks/usePagedList.js';
import {
  createErrorText,
  formatCreatedAt,
  statusBadgeClass,
  updateErrorText,
  userActions,
  userPath,
  usersPath,
  validateUserForm,
  ROLE_LABELS,
  ROLE_USER,
  STATUS_LABELS,
  USER_CREATED_TEXT,
  USERS_EMPTY_TEXT,
  USERS_ERROR_TEXT,
  USERS_PAGE_SIZE,
  USERS_PATH,
} from '../lib/users.js';
import Pagination from './Pagination.jsx';

const SELF_MARK = ' (bạn)';
const NO_ACTION_CELL = '--';
const HTTP_NOT_FOUND = 404;
const EMPTY_FORM = { username: '', password: '', role: ROLE_USER };

function FieldError({ id, text }) {
  if (!text) return null;
  return (
    <div id={id} className="invalid-feedback d-block">
      {text}
    </div>
  );
}

function inputClass(base, error) {
  return error ? `${base} is-invalid` : base;
}

// Form "Tạo tài khoản": admin tạo tài khoản hoạt động ngay. onCreated() để tải lại danh sách.
function CreateUserForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState(null); // { kind, text }
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (savingRef.current) return;
    const found = validateUserForm(form);
    setErrors(found);
    setMsg(null);
    if (Object.keys(found).length) return;
    savingRef.current = true;
    setSaving(true);
    const res = await apiFetch(USERS_PATH, { method: 'POST', body: form });
    savingRef.current = false;
    setSaving(false);
    if (res.ok) {
      setForm(EMPTY_FORM);
      setMsg({ kind: 'success', text: USER_CREATED_TEXT });
      onCreated();
    } else {
      setMsg({ kind: 'danger', text: createErrorText(res.status) });
    }
  }

  return (
    <form id="createUserForm" className="panel-body" noValidate onSubmit={onSubmit}>
      <div className="row g-3 align-items-start">
        <div className="col-md-4">
          <label htmlFor="newUsername" className="form-label">Tên đăng nhập</label>
          <input
            id="newUsername"
            type="text"
            autoComplete="off"
            className={inputClass('form-control', errors.username)}
            aria-invalid={errors.username ? 'true' : undefined}
            value={form.username}
            onChange={set('username')}
          />
          <FieldError id="newUsernameError" text={errors.username} />
        </div>
        <div className="col-md-4">
          <label htmlFor="newPassword" className="form-label">Mật khẩu</label>
          <input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            className={inputClass('form-control', errors.password)}
            aria-invalid={errors.password ? 'true' : undefined}
            value={form.password}
            onChange={set('password')}
          />
          <FieldError id="newPasswordError" text={errors.password} />
        </div>
        <div className="col-md-2">
          <label htmlFor="newRole" className="form-label">Quyền</label>
          <select
            id="newRole"
            className={inputClass('form-select', errors.role)}
            value={form.role}
            onChange={set('role')}
          >
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <FieldError id="newRoleError" text={errors.role} />
        </div>
        <div className="col-md-2 d-grid">
          <span className="form-label d-none d-md-block" aria-hidden="true">&nbsp;</span>
          <button type="submit" id="createUserSubmit" className="btn btn-primary" disabled={saving}>
            Tạo tài khoản
          </button>
        </div>
      </div>
      {msg && (
        <div id="createUserMsg" className={`alert alert-${msg.kind} mt-3 mb-0`} role={msg.kind === 'danger' ? 'alert' : 'status'}>
          {msg.text}
        </div>
      )}
    </form>
  );
}

// "Quản lý người dùng" (chỉ admin): danh sách tài khoản có phân trang, duyệt/khóa/mở khóa/đổi quyền, tạo tài khoản.
export default function UserManagementCard() {
  const { page, setPage, phase, data, reload } = usePagedList(usersPath);
  const [actionError, setActionError] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const selfId = getSessionUserId();
  const loading = phase === 'loading';

  // Tài khoản mới nhất nằm ở trang 1.
  function onCreated() {
    setPage(1);
    reload();
  }

  async function runAction(user, patch) {
    if (pendingId) return;
    setActionError('');
    setPendingId(user.id);
    const res = await apiFetch(userPath(user.id), { method: 'PATCH', body: patch });
    setPendingId(null);
    if (!res.ok) setActionError(updateErrorText(res.status, selfId !== null));
    if (res.ok || res.status === HTTP_NOT_FOUND) reload();
  }

  let body;
  if (phase === 'error') {
    body = <p className="board-empty mb-0">{USERS_ERROR_TEXT}</p>;
  } else if (!data) {
    body = (
      <p className="board-empty mb-0" role="status">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Đang tải danh sách người dùng...
      </p>
    );
  } else if (data.items.length === 0) {
    body = <p className="board-empty mb-0">{USERS_EMPTY_TEXT}</p>;
  } else {
    body = (
      <div className="table-responsive">
        <table id="usersTable" className="table table-sm event-table mb-0">
          <thead>
            <tr>
              <th scope="col">Tên đăng nhập</th>
              <th scope="col">Quyền</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Ngày tạo</th>
              <th scope="col" className="text-end">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((user) => {
              const actions = userActions(user, selfId);
              return (
                <tr key={user.id}>
                  <td className="text-break">
                    {user.username}
                    {user.id === selfId && <span className="text-muted">{SELF_MARK}</span>}
                  </td>
                  <td>{ROLE_LABELS[user.role] || user.role}</td>
                  <td>
                    <span className={statusBadgeClass(user.status)}>{STATUS_LABELS[user.status] || user.status}</span>
                  </td>
                  <td className="text-nowrap">{formatCreatedAt(user.created_at)}</td>
                  <td className="text-end">
                    {actions.length === 0 ? (
                      NO_ACTION_CELL
                    ) : (
                      <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                        {actions.map((a) => (
                          <button
                            key={a.label}
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            disabled={pendingId !== null || loading}
                            onClick={() => runAction(user, a.patch)}
                          >
                            {a.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section id="usersCard" className="card event-board mb-3" aria-labelledby="usersTitle">
      <div className="panel-head">
        <h2 id="usersTitle" className="panel-title">
          <i className="bi bi-people" aria-hidden="true" /> Quản lý người dùng
        </h2>
        <button type="button" id="usersRefresh" className="btn btn-outline-secondary btn-sm" disabled={loading} onClick={reload}>
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Làm mới
        </button>
      </div>
      <CreateUserForm onCreated={onCreated} />
      {actionError && (
        <div className="panel-body pt-0">
          <div id="usersActionError" className="alert alert-danger mb-0" role="alert">
            {actionError}
          </div>
        </div>
      )}
      {body}
      {phase === 'ready' && data.total > 0 && (
        <div className="panel-body">
          <Pagination
            page={page}
            limit={data.limit || USERS_PAGE_SIZE}
            total={data.total}
            onChange={setPage}
            disabled={loading}
            label="Phân trang người dùng"
          />
        </div>
      )}
    </section>
  );
}
