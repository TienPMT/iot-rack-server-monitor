import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import { controlErrorText, lastCmdText, LAST_CMD_IDLE_TEXT } from '../lib/control.js';

// Port sendControl() của Frontend/app.js. onConflict = rules.reload (409: chế độ có thể đã đổi).
export default function ControlCard({ onConflict }) {
  const [fan, setFan] = useState('OFF');
  const [alarm, setAlarm] = useState('OFF');
  const [msg, setMsg] = useState('');
  const [lastCmd, setLastCmd] = useState(LAST_CMD_IDLE_TEXT);
  const [sending, setSending] = useState(false);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiFetch('/api/control', { method: 'POST', body: { fan, alarm } });
      if (!aliveRef.current) return;
      const text = lastCmdText(res);
      if (text) {
        setLastCmd(text);
        setMsg('');
      } else {
        setMsg(controlErrorText(res));
        if (res.status === 409 && onConflict) onConflict();
      }
    } finally {
      if (aliveRef.current) setSending(false);
    }
  }

  return (
    <div id="controlCard" className="card shadow-sm p-3 mb-3">
      <h5 className="section-title mb-3">
        <i className="bi bi-toggles card-title-icon" aria-hidden="true" /> Điều khiển thiết bị
      </h5>
      <form id="controlForm" noValidate onSubmit={onSubmit}>
        <div className="row g-3 mb-3">
          <div className="col-md-4">
            <label htmlFor="fanCmd" className="form-label">Quạt</label>
            <select className="form-select" id="fanCmd" value={fan} onChange={(e) => setFan(e.target.value)}>
              <option value="ON">Bật</option>
              <option value="OFF">Tắt</option>
            </select>
          </div>
          <div className="col-md-4">
            <label htmlFor="alarmCmd" className="form-label">Còi</label>
            <select
              className="form-select"
              id="alarmCmd"
              value={alarm}
              onChange={(e) => setAlarm(e.target.value)}
            >
              <option value="ON">Bật</option>
              <option value="OFF">Tắt</option>
            </select>
          </div>
        </div>
        <div id="controlMsg" className="text-danger mb-2" role="alert">{msg}</div>
        <button type="submit" id="sendCmd" className="btn btn-primary" disabled={sending}>Gửi lệnh</button>
        <div id="lastCmd" className="text-muted mt-3">{lastCmd}</div>
      </form>
    </div>
  );
}
