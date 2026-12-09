import { Download, Eye, FileText, Search, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  apiRequest,
  fetchDocumentBlobUrl,
  formatBytes,
  formatDateTime
} from '../api/client.js';
import { CATEGORY_OPTIONS } from '../components/UploadModal.jsx';

export function DocumentsPage({ refreshTrigger, onOpenUpload, onInspectDocument, onChanged }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const selectedCategory = searchParams.get('category') || '';

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.set('category', selectedCategory);
      if (statusFilter) params.set('verificationStatus', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await apiRequest(`/documents${query}`);
      setDocuments(data.documents || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, statusFilter, search]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments, refreshTrigger]);

  function setCategoryFilter(catKey) {
    if (catKey) {
      setSearchParams({ category: catKey });
    } else {
      setSearchParams({});
    }
  }

  async function handleDownload(doc) {
    try {
      const url = await fetchDocumentBlobUrl(doc.id, true);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = doc.originalFileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(doc) {
    if (!window.confirm(`Delete "${doc.title}" permanently?`)) return;
    try {
      await apiRequest(`/documents/${doc.id}`, { method: 'DELETE' });
      onChanged?.();
      loadDocuments();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="row-between" style={{ marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>My Documents</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
            View, categorize, verify (simulated demo), download, or share your files.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
          <UploadCloud size={17} />
          Upload File
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="row-gap" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`btn btn-sm ${selectedCategory === '' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setCategoryFilter('')}
        >
          All Categories
        </button>
        {CATEGORY_OPTIONS.map((cat) => (
          <button
            key={cat.key}
            type="button"
            className={`btn btn-sm ${
              selectedCategory === cat.key ? 'btn-primary' : 'btn-secondary'
            }`}
            onClick={() => setCategoryFilter(cat.key)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Search & Verification Filter */}
      <div className="card" style={{ padding: 14, marginBottom: 18 }}>
        <div className="row-gap">
          <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search by title, filename, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            style={{ width: 220 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Verification Statuses</option>
            <option value="VERIFIED">Verified (Demo)</option>
            <option value="UNVERIFIED">Unverified (Demo)</option>
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading documents...</p>
      ) : documents.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <FileText size={32} color="#94a3b8" />
          <p className="muted" style={{ margin: '10px 0 14px' }}>
            No documents match your current filter.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
            Upload Document
          </button>
        </div>
      ) : (
        <div className="docs-grid">
          {documents.map((doc) => (
            <div key={doc.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="row-between">
                <span className="badge badge-primary">{doc.categoryLabel}</span>
                <span
                  className={`badge ${
                    doc.verificationStatus === 'VERIFIED' ? 'badge-verified' : 'badge-unverified'
                  }`}
                >
                  <ShieldCheck size={12} />
                  {doc.verificationStatus} (Demo)
                </span>
              </div>

              <div>
                <h3 style={{ margin: '4px 0', fontSize: '1.02rem' }}>{doc.title}</h3>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {doc.originalFileName} • {formatBytes(doc.fileSize)}
                </div>
                {doc.description && (
                  <p className="muted" style={{ fontSize: '0.82rem', margin: '6px 0 0' }}>
                    {doc.description}
                  </p>
                )}
              </div>

              <div className="muted" style={{ fontSize: '0.76rem', marginTop: 'auto' }}>
                Uploaded {formatDateTime(doc.createdAt)}
                {doc.activeShareCount > 0 && ` • ${doc.activeShareCount} active share link(s)`}
              </div>

              <div className="row-gap" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onInspectDocument(doc.id)}
                >
                  <Eye size={14} /> View & Manage
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleDownload(doc)}
                >
                  <Download size={14} /> Download
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => handleDelete(doc)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
