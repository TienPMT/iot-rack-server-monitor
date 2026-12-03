// Các trang sau khi đăng nhập: đường dẫn, nhãn tab và biểu tượng bootstrap-icons.
// adminOnly: tab chỉ hiện với admin, route bị RequireAdmin chặn với vai trò khác.
export const ROUTES = {
  overview: '/',
  control: '/control',
  commands: '/commands',
  users: '/users',
  audit: '/audit',
};

export const NAV_ITEMS = [
  { path: ROUTES.overview, label: 'Tổng quan', icon: 'bi-speedometer2', adminOnly: false },
  { path: ROUTES.control, label: 'Điều khiển', icon: 'bi-toggles', adminOnly: true },
  { path: ROUTES.commands, label: 'Lịch sử lệnh', icon: 'bi-terminal', adminOnly: true },
  { path: ROUTES.users, label: 'Người dùng', icon: 'bi-people', adminOnly: true },
  { path: ROUTES.audit, label: 'Nhật ký thao tác', icon: 'bi-journal-text', adminOnly: true },
];

export const NAV_LABEL = 'Điều hướng trang';

export function navItemsFor(role) {
  return NAV_ITEMS.filter((item) => !item.adminOnly || role === 'admin');
}
