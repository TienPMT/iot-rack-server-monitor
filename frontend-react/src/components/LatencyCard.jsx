import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import { formatMs, LATENCY_PATH, LATENCY_REFRESH_MS } from '../lib/latency.js';

export const LATENCY_ERROR_TEXT = 'Không tải được số liệu độ trễ';
export const LATENCY_EMPTY_TEXT = 'Chưa có lệnh nào trong 24 giờ';

function Stat({ id, label, value }) {
  return (
    <div className="latency-stat">
      <dt>{label}</dt>
      <dd id={id}>{value}</dd>
    </div>
  );
}

// Thẻ "Độ trễ lệnh": thời gian từ lúc gửi lệnh tới lúc thiết bị xác nhận, tính trên 24 giờ gần nhất.
export default function LatencyCard() {
  const [state, setState] = useState({ phase: 'loading', data: null });

  useEffect(() => {
    let alive = true;
    async function load() {
      const res = await apiFetch(LATENCY_PATH);
      if (!alive) return;
      if (res.ok && res.data) setState({ phase: 'ready', data: res.data });
      else setState({ phase: 'error', data: null });
    }
    load();
    const timer = setInterval(load, LATENCY_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const { phase, data } = state;
  let body;
  if (phase === 'loading') {
    body = (
      <p className="latency-note mb-0" role="status">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Đang tải số liệu độ trễ...
      </p>
    );
  } else if (phase === 'error') {
    body = <p className="latency-note mb-0">{LATENCY_ERROR_TEXT}</p>;
  } else if (!data.count) {
    body = (
      <p className="latency-note mb-0">
        {LATENCY_EMPTY_TEXT}
        {data.lost > 0 ? ` · ${data.lost} lệnh không phản hồi` : ''}
      </p>
    );
  } else {
    body = (
      <dl className="latency-stats mb-0">
        <Stat id="latP50" label="p50" value={formatMs(data.p50)} />
        <Stat id="latP95" label="p95" value={formatMs(data.p95)} />
        <Stat id="latMax" label="Lớn nhất" value={formatMs(data.max)} />
        <Stat id="latLost" label="Mất" value={String(data.lost ?? 0)} />
        <Stat id="latCount" label="Số lệnh đo" value={String(data.count)} />
      </dl>
    );
  }

  return (
    <section id="latencyCard" className="card latency-card mb-3" aria-labelledby="latencyTitle">
      <div className="panel-head">
        <h2 id="latencyTitle" className="panel-title">
          <i className="bi bi-stopwatch" aria-hidden="true" /> Độ trễ lệnh (24 giờ)
        </h2>
      </div>
      <div className="panel-body">{body}</div>
    </section>
  );
}
