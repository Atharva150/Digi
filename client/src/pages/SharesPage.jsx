import { Ban, Copy, ExternalLink, Share2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatDateTime } from '../api/client.js';

export function SharesPage({ refreshTrigger, onChanged }) {
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const loadShares = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/shares');
      setShares(data.shareLinks || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShares();
  }, [loadShares, refreshTrigger]);

  async function handleRevoke(id) {
    try {
      const data = await apiRequest(`/shares/${id}/revoke`, { method: 'PATCH' });
      setShares((prev) => prev.map((s) => (s.id === id ? data.shareLink : s)));
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  function copyLink(share) {
    const url = `${window.location.origin}/share/${share.token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(share.id);
    setTimeout(() => setCopiedId(''), 2000);
  }

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Shared Access Links</h1>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
          Manage temporary read-only links, inspect view counts, or revoke shared access anytime.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Loading share links...</p>
        ) : shares.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 30 }}>
            <Share2 size={28} color="#94a3b8" />
            <p className="muted" style={{ marginTop: 10 }}>
              No sharing links created yet. Open any document in My Documents to generate a
              temporary link.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Label</th>
                  <th>Status</th>
                  <th>Views</th>
                  <th>Expires At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shares.map((share) => (
                  <tr key={share.id}>
                    <td>
                      <strong>{share.document?.title || 'Document'}</strong>
                      <div className="muted" style={{ fontSize: '0.76rem' }}>
                        {share.document?.categoryLabel}
                      </div>
                    </td>
                    <td>{share.label || <span className="muted">Read-only share</span>}</td>
                    <td>
                      <span
                        className={`badge ${
                          share.status === 'ACTIVE'
                            ? 'badge-verified'
                            : share.status === 'REVOKED'
                            ? 'badge-danger'
                            : 'badge-unverified'
                        }`}
                      >
                        {share.status}
                      </span>
                    </td>
                    <td>{share.accessCount}</td>
                    <td className="muted">{formatDateTime(share.expiresAt)}</td>
                    <td>
                      {share.status === 'ACTIVE' ? (
                        <div className="row-gap">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => copyLink(share)}
                          >
                            <Copy size={13} />
                            {copiedId === share.id ? 'Copied' : 'Copy'}
                          </button>
                          <a
                            className="btn btn-secondary btn-sm"
                            href={`/share/${share.token}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink size={13} /> Open
                          </a>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRevoke(share.id)}
                          >
                            <Ban size={13} /> Revoke
                          </button>
                        </div>
                      ) : (
                        <span className="muted" style={{ fontSize: '0.8rem' }}>
                          {share.revokedAt
                            ? `Revoked ${formatDateTime(share.revokedAt)}`
                            : 'Expired'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
