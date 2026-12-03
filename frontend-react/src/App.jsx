import { HashRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ControlPage from './pages/ControlPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AppLayout from './components/AppLayout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import RequireAdmin from './components/RequireAdmin.jsx';
import CommandHistoryCard from './components/CommandHistoryCard.jsx';
import UserManagementCard from './components/UserManagementCard.jsx';
import AuditLogCard from './components/AuditLogCard.jsx';
import MonitorProvider from './components/MonitorProvider.jsx';
import ToastProvider from './components/ToastProvider.jsx';
import ThemeProvider from './components/ThemeProvider.jsx';
import { ROUTES } from './lib/navigation.js';
import { useAudioUnlock } from './hooks/useAudioUnlock.js';

function adminRoute(card) {
  return (
    <RequireAdmin>
      <AdminPage>{card}</AdminPage>
    </RequireAdmin>
  );
}

export default function App() {
  // Mở khoá âm thanh ở lần thao tác đầu tiên, kể cả trang Đăng nhập.
  useAudioUnlock();
  return (
    <ThemeProvider>
      <ToastProvider>
        {/* Bật sớm hành vi của React Router v7 (hết cảnh báo future flag, nâng cấp v7 sau này không đổi hành vi) */}
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              {/* Chỉ Tổng quan và Điều khiển cần MQTT; các trang admin khác không mở kết nối. */}
              <Route
                element={
                  <MonitorProvider>
                    <Outlet />
                  </MonitorProvider>
                }
              >
                <Route path={ROUTES.overview} element={<DashboardPage />} />
                <Route path={ROUTES.control} element={<RequireAdmin><ControlPage /></RequireAdmin>} />
              </Route>
              <Route path={ROUTES.commands} element={adminRoute(<CommandHistoryCard />)} />
              <Route path={ROUTES.users} element={adminRoute(<UserManagementCard />)} />
              <Route path={ROUTES.audit} element={adminRoute(<AuditLogCard />)} />
            </Route>
            <Route path="*" element={<Navigate to={ROUTES.overview} />} />
          </Routes>
        </HashRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
