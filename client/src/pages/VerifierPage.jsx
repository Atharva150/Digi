import { CheckCircle2, Eye, FileCheck2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatBytes, formatDateTime } from '../api/client.js';

export function VerifierPage({ refreshTrigger, onInspectDocument }) {
  const [assigned, setAssigned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAssigned = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/verifier/documents');
      setAssigned(data.assignedDocuments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssigned();
  }, [loadAssigned, refreshTrigger]);

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Verifier Workspace</h1>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
          Documents explicitly shared with you by owners for authorized verification review.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading shared verification queue...</p>
      ) : assigned.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <FileCheck2 size={32} color="#94a3b8" />
          <p className="muted" style={{ marginTop: 10 }}>
            No documents have been explicitly shared with you yet.
          </p>
        </div>
      ) : (
        <div className="docs-grid">
          {assigned.map((grant) => {
            const doc = grant.document;
            return (
              <div key={grant.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="row-between">
                  <span className="badge badge-primary">{doc.categoryLabel}</span>
                  <span
                    className={`badge ${
                      doc.verificationStatus === 'VERIFIED' ? 'badge-verified' : 'badge-unverified'
                    }`}
                  >
                    {doc.verificationStatus === 'VERIFIED' ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <ShieldAlert size={12} />
                    )}
                    {doc.verificationStatus}
                  </span>
                </div>

                <div>
                  <h3 style={{ margin: '4px 0', fontSize: '1.02rem' }}>{doc.title}</h3>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>
                    {doc.originalFileName} • {formatBytes(doc.fileSize)}
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginTop: 6 }}>
                    Shared by: <strong>{grant.grantedBy?.fullName}</strong> ({grant.grantedBy?.email})
                  </div>
                  {grant.note && (
                    <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                      Note: {grant.note}
                    </div>
                  )}
                </div>

                <div className="row-between muted" style={{ fontSize: '0.76rem', marginTop: 'auto' }}>
                  <span>
                    Permission:{' '}
                    <strong>{grant.canVerify ? 'Read & Verify' : 'Read-Only'}</strong>
                  </span>
                  <span>
                    {grant.expiresAt ? `Expires ${formatDateTime(grant.expiresAt)}` : 'No expiry'}
                  </span>
                </div>

                <div className="row-gap" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onInspectDocument(doc.id, { canVerify: grant.canVerify })}
                  >
                    {grant.canVerify ? <ShieldCheck size={14} /> : <Eye size={14} />}
                    {grant.canVerify ? 'Inspect & Verify' : 'View Read-Only'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
