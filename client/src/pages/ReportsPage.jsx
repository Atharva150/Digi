import { Flag, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function ReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [documentId, setDocumentId] = useState('');
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const repPromise = apiRequest('/reports/mine');
      const docPromise =
        user?.role === 'USER'
          ? apiRequest('/documents')
          : user?.role === 'VERIFIER'
          ? apiRequest('/verifier/documents')
          : Promise.resolve({});

      const [repData, docData] = await Promise.all([repPromise, docPromise]);
      setReports(repData.reports || []);

      if (user?.role === 'USER') {
        setDocuments(docData.documents || []);
      } else if (user?.role === 'VERIFIER') {
        setDocuments((docData.assignedDocuments || []).map((g) => g.document));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          documentId: documentId || null,
          reason: reason.trim(),
          details: details.trim()
        })
      });
      setMessage(data.message);
      setReason('');
      setDetails('');
      setDocumentId('');
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Submit & Track Reports</h1>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
          Flag suspicious activity, document discrepancies, or account issues for Admin
          investigation.
        </p>
      </div>

      <div className="card">
        <div className="row-gap" style={{ marginBottom: 14 }}>
          <Flag size={18} color="#1d4ed8" />
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>New Report</h2>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <form onSubmit={handleSubmit}>
          {documents.length > 0 && (
            <div className="form-group">
              <label className="form-label" htmlFor="rep-doc">
                Related Document (optional)
              </label>
              <select
                id="rep-doc"
                className="select"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
              >
                <option value="">General / System Issue</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.categoryLabel})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="rep-reason">
              Reason Summary
            </label>
            <input
              id="rep-reason"
              className="input"
              required
              minLength={3}
              maxLength={120}
              placeholder="e.g., Tampered document metadata or unauthorized link suspicion"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="rep-details">
              Investigation Details (optional)
            </label>
            <textarea
              id="rep-details"
              className="textarea"
              rows={3}
              maxLength={1000}
              placeholder="Provide context for the administrator..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Send size={15} />
            {submitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: '1.08rem' }}>My Submitted Reports</h2>
        {loading ? (
          <p className="muted">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="muted">You have not submitted any reports.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reason</th>
                  <th>Document</th>
                  <th>Status</th>
                  <th>Admin Note</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep.id}>
                    <td>
                      <strong>{rep.reason}</strong>
                      {rep.details && (
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {rep.details}
                        </div>
                      )}
                    </td>
                    <td>{rep.document?.title || <span className="muted">General</span>}</td>
                    <td>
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
                    </td>
                    <td className="muted">{rep.resolutionNote || 'Pending review'}</td>
                    <td className="muted">{formatDateTime(rep.createdAt)}</td>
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
