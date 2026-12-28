import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingState } from '../components/ui/FeedbackStates';
import { AdminLayout } from '../modules/admin/AdminLayout';
import { AdminLoginPage } from '../modules/admin/AdminLoginPage';
import { AuditLogPage } from '../modules/admin/AuditLogPage';
import { CommandCenterPage } from '../modules/admin/CommandCenterPage';
import { GameArenaPage } from '../modules/admin/GameArenaPage';
import { MissionsPage } from '../modules/admin/MissionsPage';
import { ParticipantsPage } from '../modules/admin/ParticipantsPage';
import { RewardsPage } from '../modules/admin/RewardsPage';
import { StageControlPage } from '../modules/admin/StageControlPage';
import { SystemSettingsPage } from '../modules/admin/SystemSettingsPage';
import { PresentationPage } from '../modules/presentation/PresentationPage';
import { useAuthStore } from '../stores/useAuthStore';

function AdminAuthGuard({ children }: { children: ReactNode }) {
  const { session, checked, checkSession } = useAuthStore();

  useEffect(() => {
    if (!checked) {
      void checkSession();
    }
  }, [checked, checkSession]);

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070D19]">
        <LoadingState message="Đang kiểm tra đăng nhập..." />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* Dedicated 3-Column Live Stage Control View (Single Admin Session) */}
        <Route
          path="/admin/stage"
          element={
            <AdminAuthGuard>
              <StageControlPage />
            </AdminAuthGuard>
          }
        />

        {/* Admin Management Studio (/admin) */}
        <Route
          path="/admin"
          element={
            <AdminAuthGuard>
              <AdminLayout />
            </AdminAuthGuard>
          }
        >
          <Route index element={<CommandCenterPage />} />
          <Route path="participants" element={<ParticipantsPage />} />
          <Route path="missions" element={<MissionsPage />} />
          <Route path="games" element={<GameArenaPage />} />
          <Route path="rewards" element={<RewardsPage />} />
          <Route path="settings" element={<SystemSettingsPage />} />
          <Route path="audit" element={<AuditLogPage />} />

          {/* Clean redirects for any legacy URLs */}
          <Route path="reports" element={<Navigate to="/admin" replace />} />
          <Route path="rankings" element={<Navigate to="/admin" replace />} />
          <Route path="event" element={<Navigate to="/admin/settings" replace />} />
          <Route path="storyline" element={<Navigate to="/admin/stage" replace />} />
          <Route path="media" element={<Navigate to="/admin/settings" replace />} />
        </Route>

        <Route path="/presentation/:eventCode" element={<PresentationPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
