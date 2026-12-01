import { formatDuration, formatVnDateTime } from '../lib/format.js';

export const EVENTS_EMPTY_TEXT = 'Chưa có sự kiện';

function describe(ev) {
  if (ev.status === 'online') {
    const d = formatDuration(ev.offline_duration_ms);
    return { text: d ? 'Trực tuyến trở lại sau ' + d : 'Trực tuyến', cls: 'bg-success' };
  }
  if (ev.status === 'offline') return { text: 'Mất kết nối', cls: 'bg-danger' };
  return { text: 'Chưa rõ trạng thái', cls: 'bg-secondary' };
}

// events: mảng từ /api/device/status (mới nhất trước). Không phải mảng (backend cũ) thì ẩn panel.
export default function DeviceEvents({ events }) {
  if (!Array.isArray(events)) return null;
  return (
    <div className="card shadow-sm p-3 mb-3">
      <h5 className="section-title mb-2">
        <i className="bi bi-activity card-title-icon" aria-hidden="true" /> Lịch sử kết nối thiết bị
      </h5>
      {events.length === 0 ? (
        <small className="text-muted">{EVENTS_EMPTY_TEXT}</small>
      ) : (
        <ul className="list-group list-group-flush">
          {events.map((ev, i) => {
            const d = describe(ev);
            return (
              <li key={i} className="list-group-item d-flex flex-wrap align-items-center gap-2 px-0">
                <span className={'badge ' + d.cls}>{d.text}</span>
                <small className="text-muted">{formatVnDateTime(ev.at)}</small>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
