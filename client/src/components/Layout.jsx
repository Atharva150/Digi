import {
  FileCheck2,
  FileText,
  Flag,
  LayoutDashboard,
  LogOut,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  UploadCloud
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function Layout({ onOpenUpload }) {
  const { user, logout, demoVerificationToken, verifyEmail } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/auth');
  }

  const role = user?.role || 'USER';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <div className="brand-title">DigiLocker</div>
            <div className="brand-sub">RBAC Document Vault</div>
          </div>
        </div>

        <nav className="nav-list">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={18} />
            Dashboard
          </NavLink>

          {role === 'USER' && (
            <>
              <NavLink
                to="/documents"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <FileText size={18} />
                My Documents
              </NavLink>
              <NavLink
                to="/shares"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Share2 size={18} />
                Shared Links
              </NavLink>
            </>
          )}

          {role === 'VERIFIER' && (
            <NavLink
              to="/verifier"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <FileCheck2 size={18} />
              Verification Queue
            </NavLink>
          )}

          {role === 'ADMIN' && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Shield size={18} />
              Admin Console
            </NavLink>
          )}

          <NavLink
            to="/reports"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Flag size={18} />
            Reports
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Settings size={18} />
            Account Settings
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="row-between">
              <div className="user-pill-name">{user?.fullName}</div>
              <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>
                {role}
              </span>
            </div>
            <div className="user-pill-email">{user?.email}</div>
            <div style={{ marginTop: 6 }}>
              {user?.emailVerified ? (
                <span className="badge badge-verified">Email Verified</span>
              ) : (
                <span className="badge badge-unverified">Email Unverified (Optional)</span>
              )}
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <strong style={{ fontSize: '0.96rem' }}>
              Digital Document Wallet{' '}
              <span className="badge badge-primary" style={{ marginLeft: 6 }}>
                Role: {role}
              </span>
            </strong>
            <div className="muted" style={{ fontSize: '0.78rem' }}>
              Internal demo vault — verification statuses are simulated and not government-issued
            </div>
          </div>
          {role === 'USER' && (
            <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
              <UploadCloud size={17} />
              Upload Document
            </button>
          )}
        </header>

        <main className="content">
          {!user?.emailVerified && demoVerificationToken && (
            <div className="alert alert-info">
              <div>
                <strong>Optional Email Verification Available:</strong> Demo verification token is
                ready for <span className="mono">{user?.email}</span>.
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => verifyEmail(demoVerificationToken)}
              >
                Verify Email Now
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
