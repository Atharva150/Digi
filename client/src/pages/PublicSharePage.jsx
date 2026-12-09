import { Download, Eye, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest, formatBytes, formatDateTime } from '../api/client.js';

export function PublicSharePage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadShared() {
      setLoading(true);
      setError('');
      try {
        const result = await apiRequest(`/shares/public/${token}`);
        if (active) setData(result);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadShared();
    return () => {
      active = false;
    };
  }, [token]);

  const fileViewUrl = `/api/shares/public/${token}/file`;
  const fileDownloadUrl = `/api/shares/public/${token}/file?download=1`;

  return (
    <div style={{ minHeight: '100vh', padding: '28px 20px', maxWidth: 920, margin: '0 auto' }}>
      <div className="row-between" style={{ marginBottom: 20 }}>
        <div className="row-gap">
          <ShieldCheck size={24} color="#1d4ed8" />
          <strong style={{ fontSize: '1.15rem' }}>DigiLocker Replica — Shared Document</strong>
        </div>
        <Link to="/auth" className="btn btn-secondary btn-sm">
          Open Vault Login
        </Link>
      </div>

      {loading ? (
        <div className="card">
          <p className="muted">Verifying temporary sharing link...</p>
        </div>
      ) : error ? (
        <div className="card">
          <div className="alert alert-error" style={{ marginBottom: 8 }}>
            {error}
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
            This temporary link may have expired or been revoked by the document owner.
          </p>
        </div>
      ) : (
        data && (
          <div className="card">
            <div className="alert alert-info">
              <div className="row-gap">
                <Lock size={16} />
                <span>
                  <strong>Read-Only Shared Access:</strong> Shared by{' '}
                  <strong>{data.share.ownerName}</strong>. Expires{' '}
                  {formatDateTime(data.share.expiresAt)}.
                </span>
              </div>
              <span className="badge badge-primary">
                <Eye size={12} /> Read-Only
              </span>
            </div>

            <div className="row-between" style={{ marginBottom: 14 }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '1.35rem' }}>{data.document.title}</h1>
                <div className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  {data.document.categoryLabel} • {data.document.originalFileName} •{' '}
                  {formatBytes(data.document.fileSize)}
                </div>
              </div>
              <div className="row-gap">
                {data.document.verificationStatus === 'VERIFIED' ? (
                  <span className="badge badge-verified">
                    <ShieldCheck size={13} /> Verified (Internal Demo)
                  </span>
                ) : (
                  <span className="badge badge-unverified">
                    <ShieldAlert size={13} /> Unverified (Internal Demo)
                  </span>
                )}
                <a className="btn btn-primary btn-sm" href={fileDownloadUrl}>
                  <Download size={14} /> Download
                </a>
              </div>
            </div>

            <div className="preview-frame" style={{ minHeight: 500 }}>
              {data.document.mimeType === 'application/pdf' ? (
                <iframe src={fileViewUrl} title={data.document.title} style={{ height: 520 }} />
              ) : (
                <img src={fileViewUrl} alt={data.document.title} style={{ height: 520 }} />
              )}
            </div>

            <div className="muted" style={{ marginTop: 12, fontSize: '0.78rem' }}>
              <div>
                <strong>Disclaimer:</strong> Verification status is an internal demo indicator,
                not official government verification.
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>SHA-256:</strong> <span className="mono">{data.document.sha256Hash}</span>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
