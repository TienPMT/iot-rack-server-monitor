import { Navigate } from 'react-router-dom';
import { getRole } from '../lib/session.js';
import { ROUTES } from '../lib/navigation.js';

// Chỉ ẩn trang quản trị trên giao diện; quyền thật do backend kiểm tra ở từng API.
export default function RequireAdmin({ children }) {
  return getRole() === 'admin' ? children : <Navigate to={ROUTES.overview} replace />;
}
