// Tổng số trang của danh sách phân trang (page/limit/total từ API), tối thiểu 1 để luôn hiện "Trang 1/1".
export function totalPages(total, limit) {
  if (!(total > 0) || !(limit > 0)) return 1;
  return Math.ceil(total / limit);
}
