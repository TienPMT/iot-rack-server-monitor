import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import ToastProvider from './components/ToastProvider.jsx';
import ThemeProvider from './components/ThemeProvider.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        {/* Bật sớm hành vi của React Router v7 (hết cảnh báo future flag, nâng cấp v7 sau này không đổi hành vi) */}
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <RequireAuth>
                  <DashboardPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </HashRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
