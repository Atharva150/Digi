import {
  Car,
  CheckCircle2,
  FileBadge2,
  FileCheck2,
  Files,
  FileWarning,
  FolderOpen,
  GraduationCap,
  IdCard,
  Share2,
  Shield,
  ShieldAlert,
  UploadCloud,
  Users
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, formatBytes, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORY_ICONS = {
  IDENTITY: IdCard,
  EDUCATIONAL: GraduationCap,
  DRIVING_LICENCE: Car,
  OTHER: FolderOpen
};

export function DashboardPage({ refreshTrigger, onOpenUpload, onInspectDocument }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/dashboard/summary');
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary, refreshTrigger]);

  if (loading && !summary) {
    return <p className="muted">Loading dashboard...</p>;
  }

  const role = summary?.role || user?.role || 'USER';

  return (
    <div>
      <div className="row-between" style={{ marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            {role === 'ADMIN'
              ? 'Administrator Overview'
              : role === 'VERIFIER'
              ? 'Verifier Dashboard'
              : 'Dashboard Overview'}
          </h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
            {role === 'ADMIN'
              ? 'System-level user accounts, active shares, and investigation queue.'
              : role === 'VERIFIER'
              ? 'Overview of documents explicitly shared with you for authorized verification.'
              : 'Track your uploaded documents, categories, verification status, and share links.'}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/settings')}>
          Account Settings
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {summary && role === 'ADMIN' && (
        <>
          <div className="stats-grid">
            <div className="card stat-card">
              <div>
                <div className="stat-label">Total Accounts</div>
                <div className="stat-value">{summary.stats.totalUsers}</div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  {summary.stats.activeUsers} active
                </div>
              </div>
              <div className="stat-icon">
                <Users size={20} />
              </div>
            </div>
            <div className="card stat-card">
              <div>
                <div className="stat-label">Open Reports</div>
                <div className="stat-value" style={{ color: 'var(--warning)' }}>
                  {summary.stats.openReports}
                </div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <FileWarning size={20} />
              </div>
            </div>
            <div className="card stat-card">
              <div>
                <div className="stat-label">Stored Documents</div>
                <div className="stat-value">{summary.stats.totalDocuments}</div>
              </div>
              <div className="stat-icon">
                <Files size={20} />
              </div>
            </div>
            <div className="card stat-card">
              <div>
                <div className="stat-label">Active Share Links</div>
                <div className="stat-value">{summary.stats.activeShareLinks}</div>
              </div>
              <div className="stat-icon">
                <Share2 size={20} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="row-between">
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Admin Operations</h2>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
                  Manage user roles/suspensions, investigate reports, and inspect system audit logs.
                </p>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/admin')}>
                <Shield size={16} /> Open Admin Console
              </button>
            </div>
          </div>
        </>
      )}

      {summary && role === 'VERIFIER' && (
        <>
          <div className="stats-grid">
            <div className="card stat-card">
              <div>
                <div className="stat-label">Shared With You</div>
                <div className="stat-value">{summary.stats.assignedDocuments}</div>
              </div>
              <div className="stat-icon">
                <FileCheck2 size={20} />
              </div>
            </div>
            <div className="card stat-card">
              <div>
                <div className="stat-label">Verified (Demo)</div>
                <div className="stat-value" style={{ color: 'var(--success)' }}>
                  {summary.stats.verifiedDocuments}
                </div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                <CheckCircle2 size={20} />
              </div>
            </div>
            <div className="card stat-card">
              <div>
                <div className="stat-label">Pending Review</div>
                <div className="stat-value" style={{ color: 'var(--warning)' }}>
                  {summary.stats.unverifiedDocuments}
                </div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <ShieldAlert size={20} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Recently Shared for Verification</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/verifier')}
              >
                Open Full Queue
              </button>
            </div>
            {(summary.recentAssigned || []).length === 0 ? (
              <p className="muted">No documents have been shared with you yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Owner</th>
                      <th>Permission</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentAssigned.map((item) => (
                      <tr key={item.grantId}>
                        <td>
                          <strong>{item.document.title}</strong>
                          <div className="muted" style={{ fontSize: '0.76rem' }}>
                            {item.document.categoryLabel}
                          </div>
                        </td>
                        <td className="muted">{item.grantedBy?.email}</td>
                        <td>{item.canVerify ? 'Read & Verify' : 'Read-Only'}</td>
                        <td>
                          <span
                            className={`badge ${
                              item.document.verificationStatus === 'VERIFIED'
                                ? 'badge-verified'
                                : 'badge-unverified'
                            }`}
                          >
                            {item.document.verificationStatus}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              onInspectDocument(item.document.id, { canVerify: item.canVerify })
                            }
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {summary && role === 'USER' && (
        <>
          <div className="stats-grid">
            <div className="card stat-card">
              <div>
                <div className="stat-label">Total Uploaded Documents</div>
                <div className="stat-value">{summary.stats.totalDocuments}</div>
              </div>
              <div className="stat-icon">
                <Files size={20} />
              </div>
            </div>

            <div className="card stat-card">
              <div>
                <div className="stat-label">Verified (Demo Status)</div>
                <div className="stat-value" style={{ color: 'var(--success)' }}>
                  {summary.stats.verifiedDocuments}
                </div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                <CheckCircle2 size={20} />
              </div>
            </div>

            <div className="card stat-card">
              <div>
                <div className="stat-label">Unverified Documents</div>
                <div className="stat-value" style={{ color: 'var(--warning)' }}>
                  {summary.stats.unverifiedDocuments}
                </div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
                <ShieldAlert size={20} />
              </div>
            </div>

            <div className="card stat-card">
              <div>
                <div className="stat-label">Active Shares / Verifiers</div>
                <div className="stat-value">{summary.stats.activeShareLinks}</div>
                <div className="muted" style={{ fontSize: '0.75rem' }}>
                  {summary.stats.activeVerifierGrants || 0} verifier grants
                </div>
              </div>
              <div className="stat-icon">
                <Share2 size={20} />
              </div>
            </div>
          </div>

          <h2 style={{ fontSize: '1.1rem', margin: '0 0 12px' }}>Document Categories</h2>
          <div className="categories-grid">
            {(summary.categories || []).map((cat) => {
              const Icon = CATEGORY_ICONS[cat.key] || FileBadge2;
              return (
                <div
                  key={cat.key}
                  className="card category-card"
                  onClick={() => navigate(`/documents?category=${cat.key}`)}
                >
                  <div className="row-between" style={{ marginBottom: 10 }}>
                    <div className="stat-icon">
                      <Icon size={20} />
                    </div>
                    <span className="badge badge-primary">{cat.count} files</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{cat.label}</div>
                  <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                    {cat.description}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="card">
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Recently Uploaded Documents</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/documents')}
              >
                View All Documents
              </button>
            </div>

            {(summary.recentDocuments || []).length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 16px' }}>
                <p className="muted" style={{ marginBottom: 12 }}>
                  No documents uploaded yet. Upload your first PDF, JPG, or PNG document.
                </p>
                <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
                  <UploadCloud size={16} />
                  Upload Document
                </button>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Type & Size</th>
                      <th>Verification (Demo)</th>
                      <th>Uploaded</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <strong>{doc.title}</strong>
                          <div className="muted" style={{ fontSize: '0.76rem' }}>
                            {doc.originalFileName}
                          </div>
                        </td>
                        <td>{doc.categoryLabel}</td>
                        <td>{formatBytes(doc.fileSize)}</td>
                        <td>
                          <span
                            className={`badge ${
                              doc.verificationStatus === 'VERIFIED'
                                ? 'badge-verified'
                                : 'badge-unverified'
                            }`}
                          >
                            {doc.verificationStatus}
                          </span>
                        </td>
                        <td className="muted">{formatDateTime(doc.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onInspectDocument(doc.id)}
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
