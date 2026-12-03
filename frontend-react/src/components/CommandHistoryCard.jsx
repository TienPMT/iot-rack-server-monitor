import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/apiFetch.js';
import {
  ackCell,
  commandCell,
  commandHistoryPath,
  formatCommandTime,
  sourceLabel,
  COMMAND_HISTORY_EMPTY_TEXT,
  COMMAND_HISTORY_ERROR_TEXT,
  COMMAND_HISTORY_PAGE_SIZE,
} from '../lib/commandHistory.js';
import Pagination from './Pagination.jsx';

const EMPTY_CELL = '--';

// Bảng "Lịch sử lệnh" (chỉ admin): lệnh đã gửi tới thiết bị, mới nhất trước, 10 lệnh mỗi trang.
export default function CommandHistoryCard() {
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ phase: 'loading', data: null });

  useEffect(() => {
    let alive = true;
    setState((prev) => ({ phase: 'loading', data: prev.data }));
    apiFetch(commandHistoryPath(page)).then((res) => {
      if (!alive) return;
      if (res.ok && res.data && Array.isArray(res.data.items)) setState({ phase: 'ready', data: res.data });
      else setState({ phase: 'error', data: null });
    });
    return () => {
      alive = false;
    };
  }, [page, reloadKey]);

  const { phase, data } = state;
  const loading = phase === 'loading';
  let body;
  if (phase === 'error') {
    body = <p className="board-empty mb-0">{COMMAND_HISTORY_ERROR_TEXT}</p>;
  } else if (!data) {
    body = (
      <p className="board-empty mb-0" role="status">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Đang tải lịch sử lệnh...
      </p>
    );
  } else if (data.items.length === 0) {
    body = <p className="board-empty mb-0">{COMMAND_HISTORY_EMPTY_TEXT}</p>;
  } else {
    body = (
      <div className="table-responsive">
        <table id="commandHistoryTable" className="table table-sm event-table mb-0">
          <thead>
            <tr>
              <th scope="col">Giờ</th>
              <th scope="col">Nguồn</th>
              <th scope="col">Người gửi</th>
              <th scope="col">Quạt</th>
              <th scope="col">Còi</th>
              <th scope="col">Nguồn điện</th>
              <th scope="col" className="text-end">Xác nhận</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, i) => (
              <tr key={item.cmd_id || i}>
                <td className="text-nowrap">{formatCommandTime(item.sent_at)}</td>
                <td>{sourceLabel(item.source)}</td>
                <td>{item.actor || EMPTY_CELL}</td>
                <td>{commandCell(item.commands, 'fan')}</td>
                <td>{commandCell(item.commands, 'alarm')}</td>
                <td>{commandCell(item.commands, 'power')}</td>
                <td className="text-end text-nowrap">{ackCell(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section id="commandHistoryCard" className="card event-board mb-3" aria-labelledby="commandHistoryTitle">
      <div className="panel-head">
        <h2 id="commandHistoryTitle" className="panel-title">
          <i className="bi bi-clock-history" aria-hidden="true" /> Lịch sử lệnh
        </h2>
        <button
          type="button"
          id="commandHistoryRefresh"
          className="btn btn-outline-secondary btn-sm"
          disabled={loading}
          onClick={() => setReloadKey((k) => k + 1)}
        >
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Làm mới
        </button>
      </div>
      {body}
      {phase === 'ready' && data.total > 0 && (
        <div className="panel-body">
          <Pagination
            page={page}
            limit={data.limit || COMMAND_HISTORY_PAGE_SIZE}
            total={data.total}
            onChange={setPage}
            disabled={loading}
            label="Phân trang lịch sử lệnh"
          />
        </div>
      )}
    </section>
  );
}
