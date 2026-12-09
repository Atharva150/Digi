import { UploadCloud, X } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../api/client.js';

export const CATEGORY_OPTIONS = [
  { key: 'IDENTITY', label: 'Identity documents' },
  { key: 'EDUCATIONAL', label: 'Educational certificates' },
  { key: 'DRIVING_LICENCE', label: 'Driving licence (dummy)' },
  { key: 'OTHER', label: 'Other documents' }
];

export function UploadModal({ onClose, onUploaded, defaultCategory = 'IDENTITY' }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!file) {
      setError('Please select a PDF, JPG, or PNG file.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('category', category);
    formData.append('description', description.trim());
    formData.append('file', file);

    setSubmitting(true);
    try {
      const data = await apiRequest('/documents', {
        method: 'POST',
        body: formData
      });
      onUploaded(data.document);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-header">
          <div className="row-gap">
            <UploadCloud size={20} color="#1d4ed8" />
            <strong>Upload Document</strong>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="form-group">
            <label className="form-label" htmlFor="doc-title">
              Document Title
            </label>
            <input
              id="doc-title"
              className="input"
              required
              minLength={2}
              maxLength={120}
              placeholder="e.g., Aadhaar Card Replica or B.Tech Degree"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="doc-category">
              Category
            </label>
            <select
              id="doc-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat.key} value={cat.key}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="doc-desc">
              Notes / Description (optional)
            </label>
            <textarea
              id="doc-desc"
              className="textarea"
              rows={2}
              maxLength={500}
              placeholder="Issuer, year, or personal notes"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="doc-file">
              File (PDF, JPG, PNG — max 5 MB)
            </label>
            <input
              id="doc-file"
              className="input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="row-between" style={{ marginTop: 18 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Uploading...' : 'Upload to Vault'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
