import { usePagedList } from '../hooks/usePagedList.js';
import { formatCommandTime } from '../lib/commandHistory.js';
import {
  actionLabel,
  auditDetailText,
  auditPath,
  AUDIT_EMPTY_TEXT,
  AUDIT_ERROR_TEXT,
  AUDIT_PAGE_SIZE,
} from '../lib/audit.js';
import Pagination from './Pagination.jsx';

const EMPTY_CELL = '--';

// Bảng "Nhật ký thao tác" (chỉ admin): ai đã làm gì, mới nhất trước, 10 dòng mỗi trang.
export default function AuditLogCard() {
  const { page, setPage, phase, data, reload } = usePagedList(auditPath);
  const loading = phase === 'loading';

  let body;
  if (phase === 'error') {
    body = <p className="board-empty mb-0">{AUDIT_ERROR_TEXT}</p>;
  } else if (!data) {
    body = (
      <p className="board-empty mb-0" role="status">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Đang tải nhật ký...
      </p>
    );
  } else if (data.items.length === 0) {
    body = <p className="board-empty mb-0">{AUDIT_EMPTY_TEXT}</p>;
  } else {
    body = (
      <div className="table-responsive">
        <table id="auditTable" className="table table-sm event-table mb-0">
          <thead>
            <tr>
              <th scope="col">Giờ</th>
              <th scope="col">Người làm</th>
              <th scope="col">Hành động</th>
              <th scope="col">Đối tượng</th>
              <th scope="col">Chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, i) => (
              <tr key={item.id || i}>
                <td className="text-nowrap">{formatCommandTime(item.at)}</td>
                <td>{item.actor || EMPTY_CELL}</td>
                <td>{actionLabel(item.action)}</td>
                <td className="text-break">{item.target || EMPTY_CELL}</td>
                <td className="text-break">{auditDetailText(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section id="auditCard" className="card event-board mb-3" aria-labelledby="auditTitle">
      <div className="panel-head">
        <h2 id="auditTitle" className="panel-title">
          <i className="bi bi-journal-text" aria-hidden="true" /> Nhật ký thao tác
        </h2>
        <button type="button" id="auditRefresh" className="btn btn-outline-secondary btn-sm" disabled={loading} onClick={reload}>
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Làm mới
        </button>
      </div>
      {body}
      {phase === 'ready' && data.total > 0 && (
        <div className="panel-body">
          <Pagination
            page={page}
            limit={data.limit || AUDIT_PAGE_SIZE}
            total={data.total}
            onChange={setPage}
            disabled={loading}
            label="Phân trang nhật ký thao tác"
          />
        </div>
      )}
    </section>
  );
}
