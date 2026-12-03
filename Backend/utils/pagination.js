const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Chỉ nhận chuỗi số nguyên dương: ?page=1&page=2 (mảng) hay ?limit=1.5 sẽ bị từ chối thay vì âm thầm đổi thành mặc định.
const POSITIVE_INT = /^[1-9]\d*$/;

const parsePositiveInt = (value, fallback) => {
    if (value === undefined) return fallback;
    return typeof value === 'string' && POSITIVE_INT.test(value) ? Number(value) : null;
};

/** Đọc page/limit từ query. Trả { page, limit, skip } hoặc { error } khi giá trị không hợp lệ. */
const parsePagination = (query = {}) => {
    const page = parsePositiveInt(query.page, DEFAULT_PAGE);
    const limit = parsePositiveInt(query.limit, DEFAULT_LIMIT);
    if (page === null || !Number.isSafeInteger(page)) return { error: 'page phai la so nguyen duong.' };
    if (limit === null || limit > MAX_LIMIT) return { error: `limit phai la so nguyen tu 1 den ${MAX_LIMIT}.` };
    return { page, limit, skip: (page - 1) * limit };
};

module.exports = { parsePagination, DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT };
