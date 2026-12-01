import { boardRows } from '../lib/board.js';
import { formatVnClock, formatVnDate } from '../lib/format.js';

export const EVENTS_EMPTY_TEXT = 'Chưa có sự kiện';

// Bảng sự kiện: panel sáng với bảng gọn Giờ · Sự kiện · Trạng thái (trạng thái là viên thuốc màu theo tone).
// deviceEvents: từ /api/device/status (máy chủ ghi). sessionEvents: cảnh báo và lệnh tay quan sát được trong phiên này.
export default function EventBoard({ deviceEvents, sessionEvents }) {
  const rows = boardRows({ deviceEvents, sessionEvents });
  return (
    <section id="eventBoard" className="card event-board mb-3" aria-labelledby="eventBoardTitle">
      <div className="panel-head">
        <h2 id="eventBoardTitle" className="panel-title">
          <i className="bi bi-list-ul" aria-hidden="true" /> Bảng sự kiện
        </h2>
      </div>
      <p className="board-sub">Kết nối thiết bị do máy chủ ghi; cảnh báo và lệnh tay ghi trong phiên này.</p>
      {rows.length === 0 ? (
        <p className="board-empty mb-0">{EVENTS_EMPTY_TEXT}</p>
      ) : (
        <div className="table-responsive">
        <table className="table table-sm event-table mb-0">
          <thead>
            <tr>
              <th scope="col">Giờ</th>
              <th scope="col">Sự kiện</th>
              <th scope="col" className="text-end">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.source + r.at + i}>
                <td className="board-time">
                  {formatVnClock(r.at)}
                  <span className="board-date">{formatVnDate(r.at)}</span>
                </td>
                <td>
                  {r.text}
                  {r.source === 'session' && <span className="board-source d-block">Ghi trong phiên này</span>}
                </td>
                <td className={'board-status tone-' + r.tone}>
                  <span className="status-pill">{r.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </section>
  );
}
