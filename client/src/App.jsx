import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DocumentPreviewModal } from './components/DocumentPreviewModal.jsx';
import { Layout } from './components/Layout.jsx';
import { UploadModal } from './components/UploadModal.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { DocumentsPage } from './pages/DocumentsPage.jsx';
import { PublicSharePage } from './pages/PublicSharePage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { SharesPage } from './pages/SharesPage.jsx';
import { VerifierPage } from './pages/VerifierPage.jsx';

function RoleGate({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!allowedRoles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  const [showUpload, setShowUpload] = useState(false);
  const [inspectTarget, setInspectTarget] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <p className="muted">Restoring secure session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const triggerRefresh = () => setRefreshTrigger((n) => n + 1);
  const openInspector = (id, verifierOptions = null) =>
    setInspectTarget({ id, verifierOptions });

  return (
    <>
      <Routes>
        <Route element={<Layout onOpenUpload={() => setShowUpload(true)} />}>
          <Route
            path="/"
            element={
              <DashboardPage
                refreshTrigger={refreshTrigger}
                onOpenUpload={() => setShowUpload(true)}
                onInspectDocument={openInspector}
              />
            }
          />
          <Route
            path="/documents"
            element={
              <RoleGate allowedRoles={['USER']}>
                <DocumentsPage
                  refreshTrigger={refreshTrigger}
                  onOpenUpload={() => setShowUpload(true)}
                  onInspectDocument={(id) => openInspector(id)}
                  onChanged={triggerRefresh}
                />
              </RoleGate>
            }
          />
          <Route
            path="/shares"
            element={
              <RoleGate allowedRoles={['USER']}>
                <SharesPage refreshTrigger={refreshTrigger} onChanged={triggerRefresh} />
              </RoleGate>
            }
          />
          <Route
            path="/verifier"
            element={
              <RoleGate allowedRoles={['VERIFIER']}>
                <VerifierPage
                  refreshTrigger={refreshTrigger}
                  onInspectDocument={openInspector}
                />
              </RoleGate>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleGate allowedRoles={['ADMIN']}>
                <AdminPage />
              </RoleGate>
            }
          />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {showUpload && user.role === 'USER' && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onUploaded={() => triggerRefresh()}
        />
      )}

      {inspectTarget && (
        <DocumentPreviewModal
          documentId={inspectTarget.id}
          verifierOptions={inspectTarget.verifierOptions}
          onClose={() => setInspectTarget(null)}
          onUpdated={triggerRefresh}
          onDeleted={triggerRefresh}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/share/:token" element={<PublicSharePage />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  );
}
