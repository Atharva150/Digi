import { CheckCircle2, KeyRound, MailCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { apiRequest, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function SettingsPage() {
  const { user, demoVerificationToken, verifyEmail, resendVerification, updateAccount } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const [verifyMsg, setVerifyMsg] = useState('');

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      await updateAccount({ fullName, phone });
      setProfileMsg('Profile details updated.');
    } catch (err) {
      setProfileErr(err.message);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      const data = await apiRequest('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setPwMsg(data.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwErr(err.message);
    }
  }

  async function handleTriggerDemoVerification() {
    setVerifyMsg('');
    const data = await resendVerification();
    if (data.verificationDemoToken) {
      await verifyEmail(data.verificationDemoToken);
      setVerifyMsg('Email verified via simulated verification flow.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Account Settings</h1>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>
          Manage your profile, optional email verification, and password security.
        </p>
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: 14 }}>
          <div className="row-gap">
            <UserCheck size={18} color="#1d4ed8" />
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Profile Information</h2>
          </div>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Member since {formatDateTime(user?.createdAt)}
          </span>
        </div>

        {profileErr && <div className="alert alert-error">{profileErr}</div>}
        {profileMsg && <div className="alert alert-success">{profileMsg}</div>}

        <form onSubmit={handleSaveProfile}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="input" value={user?.email || ''} disabled />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="set-name">
              Full Name
            </label>
            <input
              id="set-name"
              className="input"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="set-phone">
              Phone Number (optional)
            </label>
            <input
              id="set-phone"
              className="input"
              placeholder="+91 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Save Profile Changes
          </button>
        </form>
      </div>

      <div className="card">
        <div className="row-between">
          <div className="row-gap">
            <MailCheck size={18} color="#1d4ed8" />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Email Verification (Optional)</h2>
              <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.84rem' }}>
                Verify your account email using the simulated verification token flow.
              </p>
            </div>
          </div>

          {user?.emailVerified ? (
            <span className="badge badge-verified">
              <CheckCircle2 size={14} /> Verified
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                demoVerificationToken
                  ? verifyEmail(demoVerificationToken)
                  : handleTriggerDemoVerification()
              }
            >
              Verify Email (Demo)
            </button>
          )}
        </div>
        {verifyMsg && (
          <div className="alert alert-success" style={{ marginTop: 12, marginBottom: 0 }}>
            {verifyMsg}
          </div>
        )}
      </div>

      <div className="card">
        <div className="row-gap" style={{ marginBottom: 14 }}>
          <KeyRound size={18} color="#1d4ed8" />
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Change Password</h2>
        </div>

        {pwErr && <div className="alert alert-error">{pwErr}</div>}
        {pwMsg && <div className="alert alert-success">{pwMsg}</div>}

        <form onSubmit={handleChangePassword}>
          <div className="form-group">
            <label className="form-label" htmlFor="curr-pw">
              Current Password
            </label>
            <input
              id="curr-pw"
              type="password"
              className="input"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="new-pw">
              New Password
            </label>
            <input
              id="new-pw"
              type="password"
              className="input"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
