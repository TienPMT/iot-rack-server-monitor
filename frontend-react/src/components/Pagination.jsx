import { totalPages } from '../lib/pagination.js';

export const PREV_TEXT = 'Trước';
export const NEXT_TEXT = 'Sau';

// Thanh phân trang Trước/Sau dùng chung cho các danh sách admin (lịch sử lệnh, người dùng, nhật ký).
// page bắt đầu từ 1; onChange(page mới). disabled: khoá cả hai nút khi đang tải.
export default function Pagination({ page, limit, total, onChange, disabled = false, label }) {
  const pages = totalPages(total, limit);
  return (
    <nav className="d-flex align-items-center justify-content-end gap-2" aria-label={label}>
      <button
        type="button"
        className="btn btn-outline-secondary btn-sm"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <i className="bi bi-chevron-left me-1" aria-hidden="true" />
        {PREV_TEXT}
      </button>
      <span className="latency-note" aria-live="polite">
        Trang {page}/{pages}
      </span>
      <button
        type="button"
        className="btn btn-outline-secondary btn-sm"
        disabled={disabled || page >= pages}
        onClick={() => onChange(page + 1)}
      >
        {NEXT_TEXT}
        <i className="bi bi-chevron-right ms-1" aria-hidden="true" />
      </button>
    </nav>
  );
}
