import {
  CheckCircle2,
  Copy,
  Download,
  History,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  apiRequest,
  fetchDocumentBlobUrl,
  formatBytes,
  formatDateTime
} from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CATEGORY_OPTIONS } from './UploadModal.jsx';

export function DocumentPreviewModal({
  documentId,
  verifierOptions = null,
  onClose,
  onUpdated,
  onDeleted
}) {
  const { user } = useAuth();
  const isOwnerUser = user?.role === 'USER';
  const isVerifier = user?.role === 'VERIFIER';
  const canVerify = isVerifier && verifierOptions?.canVerify !== false;

  const [doc, setDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [shares, setShares] = useState([]);
  const [verifierGrants, setVerifierGrants] = useState([]);
  const [verifierDirectory, setVerifierDirectory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Category & verification controls
  const [selectedCategory, setSelectedCategory] = useState('OTHER');
  const [verificationNote, setVerificationNote] = useState('');
  const [busy, setBusy] = useState(false);

  // Public share link generator
  const [shareMinutes, setShareMinutes] = useState(60);
  const [shareLabel, setShareLabel] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // Explicit Verifier share generator
  const [verifierEmail, setVerifierEmail] = useState('');
  const [grantCanVerify, setGrantCanVerify] = useState(true);
  const [grantNote, setGrantNote] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [
        apiRequest(`/documents/${documentId}`),
        fetchDocumentBlobUrl(documentId, false)
      ];

      if (isOwnerUser) {
        requests.push(
          apiRequest(`/shares?documentId=${documentId}`),
          apiRequest(`/verifier/grants?documentId=${documentId}`),
          apiRequest('/verifier/directory')
        );
      }

      const [detailData, blobUrl, shareData, grantData, dirData] = await Promise.all(requests);
      setDoc(detailData.document);
      setSelectedCategory(detailData.document.category);
      if (isOwnerUser) {
        setShares(shareData?.shareLinks || []);
        setVerifierGrants(grantData?.grants || []);
        const verifiers = dirData?.verifiers || [];
        setVerifierDirectory(verifiers);
        if (verifiers.length > 0 && !verifierEmail) {
          setVerifierEmail(verifiers[0].email);
        }
      }
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return blobUrl;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [documentId, isOwnerUser]);

  useEffect(() => {
    loadDetails();
    return () => {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
    };
  }, [loadDetails]);

  async function handleDownload() {
    try {
      const url = await fetchDocumentBlobUrl(documentId, true);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = doc.originalFileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCategorySave() {
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const data = await apiRequest(`/documents/${documentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ category: selectedCategory })
      });
      setDoc((prev) => ({ ...prev, ...data.document }));
      setStatusMessage('Document category updated.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleVerification(targetStatus) {
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const data = await apiRequest(`/documents/${documentId}/verification`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: targetStatus,
          note: verificationNote.trim()
        })
      });
      setDoc(data.document);
      setVerificationNote('');
      setStatusMessage(data.message);
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateShare(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const data = await apiRequest('/shares', {
        method: 'POST',
        body: JSON.stringify({
          documentId,
          expiresInMinutes: Number(shareMinutes),
          label: shareLabel.trim()
        })
      });
      setShares((prev) => [data.shareLink, ...prev]);
      setShareLabel('');
      setStatusMessage('Temporary read-only share link created.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeShare(shareId) {
    setBusy(true);
    setError('');
    try {
      const data = await apiRequest(`/shares/${shareId}/revoke`, { method: 'PATCH' });
      setShares((prev) => prev.map((s) => (s.id === shareId ? data.shareLink : s)));
      setStatusMessage('Shared link revoked immediately.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGrantVerifier(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const data = await apiRequest('/verifier/grants', {
        method: 'POST',
        body: JSON.stringify({
          documentId,
          verifierEmail: verifierEmail.trim(),
          canVerify: grantCanVerify,
          note: grantNote.trim()
        })
      });
      setVerifierGrants((prev) => [data.grant, ...prev.filter((g) => g.verifierId !== data.grant.verifierId || g.status !== 'ACTIVE')]);
      setGrantNote('');
      setStatusMessage(data.message);
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeVerifier(grantId) {
    setBusy(true);
    setError('');
    try {
      const data = await apiRequest(`/verifier/grants/${grantId}/revoke`, { method: 'PATCH' });
      setVerifierGrants((prev) => prev.map((g) => (g.id === grantId ? data.grant : g)));
      setStatusMessage('Verifier access revoked.');
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this document and all its sharing links permanently?')) return;
    setBusy(true);
    try {
      await apiRequest(`/documents/${documentId}`, { method: 'DELETE' });
      onDeleted?.();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function copyShareUrl(share) {
    const url = `${window.location.origin}/share/${share.token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(share.id);
    setTimeout(() => setCopiedId(''), 2000);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal modal-lg">
        <div className="modal-header">
          <div>
            <strong>{doc?.title || 'Document Inspector'}</strong>
            {doc && (
              <div className="muted" style={{ fontSize: '0.78rem' }}>
                {doc.originalFileName} • {formatBytes(doc.fileSize)} • {doc.categoryLabel}
              </div>
            )}
          </div>
          <div className="row-gap">
            {doc && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownload}>
                <Download size={15} />
                Download
              </button>
            )}
            {doc && isOwnerUser && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={handleDelete}
              >
                <Trash2 size={15} />
                Delete
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          {statusMessage && <div className="alert alert-success">{statusMessage}</div>}

          {loading ? (
            <p className="muted">Loading document preview and metadata...</p>
          ) : (
            doc && (
              <div className="preview-split">
                <div>
                  <div className="preview-frame">
                    {doc.mimeType === 'application/pdf' ? (
                      <iframe src={previewUrl} title={doc.title} />
                    ) : (
                      <img src={previewUrl} alt={doc.title} />
                    )}
                  </div>
                  <div style={{ marginTop: 10, fontSize: '0.78rem' }} className="muted">
                    <div>
                      <strong>SHA-256 Integrity Checksum:</strong>{' '}
                      <span className="mono">{doc.sha256Hash}</span>
                    </div>
                    {doc.description && <div style={{ marginTop: 4 }}>{doc.description}</div>}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {isOwnerUser && (
                    <div className="card" style={{ padding: 14 }}>
                      <div className="form-label" style={{ marginBottom: 8 }}>
                        Document Category
                      </div>
                      <div className="row-gap">
                        <select
                          className="select"
                          style={{ flex: 1 }}
                          value={selectedCategory}
                          onChange={(e) => setSelectedCategory(e.target.value)}
                        >
                          {CATEGORY_OPTIONS.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busy || selectedCategory === doc.category}
                          onClick={handleCategorySave}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Simulated Verification Status & History */}
                  <div className="card" style={{ padding: 14 }}>
                    <div className="row-between" style={{ marginBottom: 8 }}>
                      <strong style={{ fontSize: '0.9rem' }}>Simulated Verification</strong>
                      {doc.verificationStatus === 'VERIFIED' ? (
                        <span className="badge badge-verified">
                          <ShieldCheck size={13} /> Verified (Demo)
                        </span>
                      ) : (
                        <span className="badge badge-unverified">
                          <ShieldAlert size={13} /> Unverified (Demo)
                        </span>
                      )}
                    </div>
                    <p className="muted" style={{ fontSize: '0.76rem', margin: '0 0 10px' }}>
                      Internal demo status only — not official government verification.
                    </p>

                    {canVerify ? (
                      <>
                        <input
                          className="input"
                          placeholder="Optional verifier note..."
                          value={verificationNote}
                          onChange={(e) => setVerificationNote(e.target.value)}
                          style={{ marginBottom: 8 }}
                        />
                        <div className="row-gap">
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={busy || doc.verificationStatus === 'VERIFIED'}
                            onClick={() => handleToggleVerification('VERIFIED')}
                          >
                            <CheckCircle2 size={14} /> Mark Verified
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={busy || doc.verificationStatus === 'UNVERIFIED'}
                            onClick={() => handleToggleVerification('UNVERIFIED')}
                          >
                            Mark Unverified
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="alert alert-info" style={{ padding: '8px 10px', fontSize: '0.78rem', marginBottom: 8 }}>
                        {isVerifier
                          ? 'This document was shared as Read-Only (verification disabled).'
                          : 'Share this document with an authorized Verifier below to update its verification status.'}
                      </div>
                    )}

                    <div style={{ marginTop: 12 }}>
                      <div
                        className="row-gap muted"
                        style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}
                      >
                        <History size={14} /> Verification History
                      </div>
                      <div className="timeline">
                        {(doc.verificationLogs || []).map((log) => (
                          <div
                            key={log.id}
                            className={`timeline-item ${log.status.toLowerCase()}`}
                          >
                            <div>
                              <strong>{log.status}</strong> by {log.actorName} ({log.actorRole}) •{' '}
                              <span className="muted">{formatDateTime(log.createdAt)}</span>
                            </div>
                            {log.note && <div className="muted">{log.note}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {isOwnerUser && (
                    <>
                      {/* Explicit Verifier Sharing */}
                      <div className="card" style={{ padding: 14 }}>
                        <div className="row-gap" style={{ marginBottom: 8 }}>
                          <UserCheck size={16} color="#1d4ed8" />
                          <strong style={{ fontSize: '0.9rem' }}>Share with Authorized Verifier</strong>
                        </div>

                        <form onSubmit={handleGrantVerifier}>
                          <div className="form-group" style={{ marginBottom: 8 }}>
                            {verifierDirectory.length > 0 ? (
                              <select
                                className="select"
                                value={verifierEmail}
                                onChange={(e) => setVerifierEmail(e.target.value)}
                              >
                                {verifierDirectory.map((v) => (
                                  <option key={v.id} value={v.email}>
                                    {v.fullName} ({v.email})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                className="input"
                                type="email"
                                required
                                placeholder="verifier@example.com"
                                value={verifierEmail}
                                onChange={(e) => setVerifierEmail(e.target.value)}
                              />
                            )}
                          </div>
                          <div className="row-between" style={{ marginBottom: 8, fontSize: '0.8rem' }}>
                            <label className="row-gap" style={{ cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={grantCanVerify}
                                onChange={(e) => setGrantCanVerify(e.target.checked)}
                              />
                              Allow verification action
                            </label>
                            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                              Grant Access
                            </button>
                          </div>
                          <input
                            className="input"
                            placeholder="Optional instructions for verifier..."
                            value={grantNote}
                            onChange={(e) => setGrantNote(e.target.value)}
                          />
                        </form>

                        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {verifierGrants.map((g) => (
                            <div
                              key={g.id}
                              style={{
                                border: '1px solid var(--border)',
                                borderRadius: 8,
                                padding: 8,
                                fontSize: '0.78rem'
                              }}
                            >
                              <div className="row-between">
                                <strong>{g.verifier?.fullName || g.verifier?.email}</strong>
                                <span
                                  className={`badge ${
                                    g.status === 'ACTIVE'
                                      ? 'badge-verified'
                                      : g.status === 'REVOKED'
                                      ? 'badge-danger'
                                      : 'badge-unverified'
                                  }`}
                                >
                                  {g.status}
                                </span>
                              </div>
                              <div className="muted">
                                {g.canVerify ? 'Read & Verify' : 'Read-Only'}
                              </div>
                              {g.status === 'ACTIVE' && (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  style={{ marginTop: 6 }}
                                  disabled={busy}
                                  onClick={() => handleRevokeVerifier(g.id)}
                                >
                                  Revoke Verifier Access
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Temporary Public Sharing */}
                      <div className="card" style={{ padding: 14 }}>
                        <div className="row-gap" style={{ marginBottom: 8 }}>
                          <Link2 size={16} color="#1d4ed8" />
                          <strong style={{ fontSize: '0.9rem' }}>Temporary Read-Only Link</strong>
                        </div>

                        <form onSubmit={handleCreateShare}>
                          <div className="row-gap" style={{ marginBottom: 8 }}>
                            <select
                              className="select"
                              style={{ flex: 1 }}
                              value={shareMinutes}
                              onChange={(e) => setShareMinutes(Number(e.target.value))}
                            >
                              <option value={15}>Expires in 15 minutes</option>
                              <option value={60}>Expires in 1 hour</option>
                              <option value={1440}>Expires in 24 hours</option>
                              <option value={10080}>Expires in 7 days</option>
                            </select>
                            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                              Generate Link
                            </button>
                          </div>
                          <input
                            className="input"
                            placeholder="Recipient / purpose label (optional)"
                            value={shareLabel}
                            onChange={(e) => setShareLabel(e.target.value)}
                          />
                        </form>

                        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {shares.length === 0 ? (
                            <span className="muted" style={{ fontSize: '0.8rem' }}>
                              No public sharing links created for this document yet.
                            </span>
                          ) : (
                            shares.map((s) => (
                              <div
                                key={s.id}
                                style={{
                                  border: '1px solid var(--border)',
                                  borderRadius: 8,
                                  padding: 8,
                                  fontSize: '0.78rem'
                                }}
                              >
                                <div className="row-between">
                                  <strong>{s.label || 'Read-only link'}</strong>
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
                                </div>
                                <div className="muted" style={{ margin: '4px 0' }}>
                                  Expires: {formatDateTime(s.expiresAt)} • Views: {s.accessCount}
                                </div>
                                {s.status === 'ACTIVE' && (
                                  <div className="row-gap">
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => copyShareUrl(s)}
                                    >
                                      <Copy size={13} />
                                      {copiedId === s.id ? 'Copied!' : 'Copy Link'}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      disabled={busy}
                                      onClick={() => handleRevokeShare(s.id)}
                                    >
                                      Revoke
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
