import { Ban, FileWarning, ScrollText, ShieldAlert, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminPage() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState('users');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [shares, setShares] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [reportFilter, setReportFilter] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const userParams = new URLSearchParams();
      if (roleFilter) userParams.set('role', roleFilter);
      if (search.trim()) userParams.set('search', search.trim());
      const userQuery = userParams.toString() ? `?${userParams.toString()}` : '';
      const repQuery = reportFilter ? `?status=${reportFilter}` : '';

      const [ov, us, rep, sh, logs] = await Promise.all([
        apiRequest('/admin/overview'),
        apiRequest(`/admin/users${userQuery}`),
        apiRequest(`/admin/reports${repQuery}`),
        apiRequest('/admin/records/shares'),
        apiRequest('/admin/audit-logs?limit=50')
      ]);

      setOverview(ov.stats);
      setUsers(us.users || []);
      setReports(rep.reports || []);
      setShares(sh.shareLinks || []);
      setAuditLogs(logs.auditLogs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search, reportFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleUpdateUser(targetId, payload) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/admin/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      setSuccess(data.message);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateReport(reportId, status) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          resolutionNote: resolutionNotes[reportId] || ''
        })
      });
      setSuccess(data.message);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAdminRevokeShare(shareId) {
    setError('');
    setSuccess('');
    try {
      const data = await apiRequest(`/admin/records/shares/${shareId}/revoke`, {
        method: 'PATCH'
      });
      setSuccess(data.message);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Admin Operations Console</h1>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
          Manage user accounts and roles, investigate submitted reports, and audit system records.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {overview && (
        <div className="stats-grid">
          <div className="card stat-card">
            <div>
              <div className="stat-label">Total Accounts</div>
              <div className="stat-value">{overview.totalUsers}</div>
              <div className="muted" style={{ fontSize: '0.75rem' }}>
                USER: {overview.roleCounts?.USER || 0} • VERIFIER: {overview.roleCounts?.VERIFIER || 0} • ADMIN: {overview.roleCounts?.ADMIN || 0}
              </div>
            </div>
            <div className="stat-icon">
              <Users size={20} />
            </div>
          </div>

          <div className="card stat-card">
            <div>
              <div className="stat-label">Open / Reviewing Reports</div>
              <div className="stat-value" style={{ color: 'var(--warning)' }}>
                {overview.openReports}
              </div>
            </div>
            <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
              <FileWarning size={20} />
            </div>
          </div>

          <div className="card stat-card">
            <div>
              <div className="stat-label">System Documents</div>
              <div className="stat-value">{overview.totalDocuments}</div>
              <div className="muted" style={{ fontSize: '0.75rem' }}>
                {overview.verifiedDocuments} verified (demo)
              </div>
            </div>
            <div className="stat-icon">
              <ShieldAlert size={20} />
            </div>
          </div>

          <div className="card stat-card">
            <div>
              <div className="stat-label">Active Shares / Verifiers</div>
              <div className="stat-value">{overview.activeShareLinks}</div>
              <div className="muted" style={{ fontSize: '0.75rem' }}>
                {overview.activeVerifierGrants} active verifier grants
              </div>
            </div>
            <div className="stat-icon">
              <ScrollText size={20} />
            </div>
          </div>
        </div>
      )}

      <div className="tabs" style={{ maxWidth: 640 }}>
        <button
          type="button"
          className={`tab-btn ${tab === 'users' ? 'active' : ''}`}
          onClick={() => setTab('users')}
        >
          Manage Accounts ({users.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'reports' ? 'active' : ''}`}
          onClick={() => setTab('reports')}
        >
          Investigate Reports ({reports.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'records' ? 'active' : ''}`}
          onClick={() => setTab('records')}
        >
          System Records & Logs
        </button>
      </div>

      {loading && !overview ? (
        <p className="muted">Loading admin console...</p>
      ) : tab === 'users' ? (
        <div className="card">
          <div className="row-gap" style={{ marginBottom: 14 }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Search user name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ width: 180 }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              <option value="USER">USER</option>
              <option value="VERIFIER">VERIFIER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Assigned Role</th>
                  <th>Status</th>
                  <th>Docs</th>
                  <th>Account Controls</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.fullName}</strong>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {u.email}
                        </div>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 140 }}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })}
                        >
                          <option value="USER">USER</option>
                          <option value="VERIFIER">VERIFIER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td>
                        <span className={`badge ${u.isActive ? 'badge-verified' : 'badge-danger'}`}>
                          {u.isActive ? 'ACTIVE' : 'SUSPENDED'}
                        </span>
                      </td>
                      <td>{u.counts?.documents ?? 0}</td>
                      <td>
                        {isSelf ? (
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            Current Admin
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-success'}`}
                            onClick={() => handleUpdateUser(u.id, { isActive: !u.isActive })}
                          >
                            {u.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'reports' ? (
        <div className="card">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <strong>Submitted Reports</strong>
            <select
              className="select"
              style={{ width: 200 }}
              value={reportFilter}
              onChange={(e) => setReportFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="DISMISSED">DISMISSED</option>
            </select>
          </div>

          {reports.length === 0 ? (
            <p className="muted">No reports match the current filter.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 14
                  }}
                >
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <strong>{rep.reason}</strong>
                    <span
                      className={`badge ${
                        rep.status === 'RESOLVED'
                          ? 'badge-verified'
                          : rep.status === 'DISMISSED'
                          ? 'badge-danger'
                          : 'badge-unverified'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>
                    Reporter: {rep.reporter?.fullName} ({rep.reporter?.email}, {rep.reporter?.role}) •{' '}
                    {formatDateTime(rep.createdAt)}
                    {rep.document && ` • Document: "${rep.document.title}"`}
                  </div>
                  {rep.details && <p style={{ margin: '0 0 10px', fontSize: '0.86rem' }}>{rep.details}</p>}
                  {rep.resolutionNote && (
                    <div className="alert alert-info" style={{ marginBottom: 10 }}>
                      <span>
                        <strong>Resolution Note:</strong> {rep.resolutionNote}
                      </span>
                    </div>
                  )}

                  <div className="row-gap">
                    <input
                      className="input"
                      style={{ flex: 1, minWidth: 200 }}
                      placeholder="Add investigation / resolution note..."
                      value={resolutionNotes[rep.id] ?? ''}
                      onChange={(e) =>
                        setResolutionNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleUpdateReport(rep.id, 'UNDER_REVIEW')}
                    >
                      Under Review
                    </button>
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => handleUpdateReport(rep.id, 'RESOLVED')}
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleUpdateReport(rep.id, 'DISMISSED')}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
              System-Level Share Records
            </h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Views</th>
                    <th>Expires</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shares.map((s) => (
                    <tr key={s.id}>
                      <td>{s.document?.title || 'Document'}</td>
                      <td className="muted">{s.owner?.email}</td>
                      <td>
                        <span
                          className={`badge ${
                            s.status === 'ACTIVE'
                              ? 'badge-verified'
                              : s.status === 'REVOKED'
                              ? 'badge-danger'
                              : 'badge-unverified'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td>{s.accessCount}</td>
                      <td className="muted">{formatDateTime(s.expiresAt)}</td>
                      <td>
                        {s.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleAdminRevokeShare(s.id)}
                          >
                            <Ban size={13} /> Force Revoke
                          </button>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>System Audit Logs</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="muted">{formatDateTime(log.createdAt)}</td>
                      <td>{log.actorEmail}</td>
                      <td>
                        <span className="badge badge-primary">{log.actorRole}</span>
                      </td>
                      <td className="mono">{log.action}</td>
                      <td>{log.targetType}</td>
                      <td className="muted">{log.details || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
