import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import {
  lastCommandText,
  lastCommandStatusText,
  LAST_COMMAND_PATH,
  LAST_COMMAND_POLL_MS,
  LAST_COMMAND_EMPTY_TEXT,
  LAST_COMMAND_ERROR_TEXT,
} from '../lib/lastCommand.js';

// Thẻ "Lệnh gần nhất": lệnh backend đã gửi tới thiết bị (rule engine hoặc admin), mọi vai trò đều thấy.
export default function LastCommandCard() {
  const [state, setState] = useState({ phase: 'loading', text: null, status: null });

  useEffect(() => {
    let alive = true;
    async function load() {
      const res = await apiFetch(LAST_COMMAND_PATH);
      if (!alive) return;
      if (res.ok && res.data) {
        setState({ phase: 'ready', text: lastCommandText(res.data), status: lastCommandStatusText(res.data) });
      } else {
        setState({ phase: 'error', text: null, status: null });
      }
    }
    load();
    const timer = setInterval(load, LAST_COMMAND_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const { phase, text, status } = state;
  let body;
  if (phase === 'loading') {
    body = (
      <p className="latency-note mb-0" role="status">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Đang tải lệnh gần nhất...
      </p>
    );
  } else if (phase === 'error') {
    body = <p className="latency-note mb-0">{LAST_COMMAND_ERROR_TEXT}</p>;
  } else {
    body = (
      <>
        <p id="lastCommandText" className={text ? 'mb-0' : 'latency-note mb-0'}>
          {text || LAST_COMMAND_EMPTY_TEXT}
        </p>
        {status && (
          <p id="lastCommandStatus" className="latency-note mb-0">
            {status}
          </p>
        )}
      </>
    );
  }

  return (
    <section id="lastCommandCard" className="card mb-3" aria-labelledby="lastCommandTitle">
      <div className="panel-head">
        <h2 id="lastCommandTitle" className="panel-title">
          <i className="bi bi-send" aria-hidden="true" /> Lệnh điều khiển gần nhất
        </h2>
      </div>
      <div className="panel-body">{body}</div>
    </section>
  );
}
