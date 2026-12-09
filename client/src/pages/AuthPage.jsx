import { Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage() {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ fullName, email, password, phone });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-hero">
          <div>
            <div className="row-gap" style={{ marginBottom: 18 }}>
              <ShieldCheck size={32} color="#93c5fd" />
              <span style={{ fontSize: '1.3rem', fontWeight: 700 }}>DigiLocker Replica</span>
            </div>
            <h1 style={{ fontSize: '1.9rem', lineHeight: 1.2, margin: '0 0 12px' }}>
              Secure Personal Document Vault
            </h1>
            <p style={{ color: '#dbeafe', fontSize: '0.94rem', margin: 0 }}>
              Store, categorize, verify (simulated demo), and temporarily share your identity,
              educational, and licence documents with read-only links.
            </p>
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.1)',
              padding: 14,
              borderRadius: 10,
              fontSize: '0.82rem',
              color: '#e0f2fe'
            }}
          >
            <div className="row-gap" style={{ marginBottom: 6 }}>
              <Lock size={15} />
              <strong>Security Architecture</strong>
            </div>
            bcrypt password hashing • JWT with server-side logout revocation • Zod schema
            validation • Helmet + CORS + Rate Limiting • Magic-byte Multer file checks
          </div>
        </div>

        <div className="auth-form-panel">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="auth-name">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    className="input"
                    required
                    minLength={2}
                    placeholder="Atharva Kulkarni"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="auth-phone">
                    Phone Number (optional)
                  </label>
                  <input
                    id="auth-phone"
                    className="input"
                    placeholder="+91 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="auth-email">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                className="input"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                className="input"
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode === 'register' && (
                <span className="muted" style={{ fontSize: '0.75rem' }}>
                  Must include uppercase, lowercase, and at least one number.
                </span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 8 }}
              disabled={submitting}
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to Vault'
                : 'Register & Open Vault'}
            </button>
          </form>

          {mode === 'login' && (
            <div
              style={{
                marginTop: 18,
                padding: 12,
                borderRadius: 10,
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
                fontSize: '0.78rem'
              }}
            >
              <strong style={{ display: 'block', marginBottom: 8 }}>
                Seeded Role Accounts (Password: <span className="mono">DemoUser@123</span>):
              </strong>
              <div className="row-gap">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEmail('demo@digilocker.local');
                    setPassword('DemoUser@123');
                  }}
                >
                  User A
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEmail('userb@digilocker.local');
                    setPassword('DemoUser@123');
                  }}
                >
                  User B
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEmail('verifier@digilocker.local');
                    setPassword('DemoUser@123');
                  }}
                >
                  Verifier
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEmail('admin@digilocker.local');
                    setPassword('DemoUser@123');
                  }}
                >
                  Admin
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
