import React, { useEffect, useState } from 'react';
import { Save, KeyRound, LogOut, Upload, Trash2 } from 'lucide-react';
import { AdminStatusBadge } from '../AdminShared';

function compressAvatarDataUrl(dataUrl, maxDim = 256) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function AdminProfileSection({
  adminUser,
  onUpdateProfile,
  onLogout,
  onShowToast,
}) {
  const isVendorAdmin = adminUser?.portalRole === 'admin';
  const [name, setName] = useState(adminUser?.name || 'Vikramaditya Rao');
  const [email, setEmail] = useState(adminUser?.email || 'superadmin@booknova.in');
  const [phone, setPhone] = useState(adminUser?.phone || '+91 98450 88102');
  const [avatarUrl, setAvatarUrl] = useState(adminUser?.avatarUrl || '');
  const [notifyAlerts, setNotifyAlerts] = useState(true);
  const [digestMail, setDigestMail] = useState(true);

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');
  const [passMsg, setPassMsg] = useState('');

  useEffect(() => {
    setName(adminUser?.name || 'Vikramaditya Rao');
    setEmail(adminUser?.email || 'superadmin@booknova.in');
    setPhone(adminUser?.phone || '+91 98450 88102');
    setAvatarUrl(adminUser?.avatarUrl || '');
  }, [adminUser?.id, adminUser?.name, adminUser?.email, adminUser?.phone, adminUser?.avatarUrl]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const optimized = file.type === 'image/svg+xml'
          ? reader.result
          : await compressAvatarDataUrl(reader.result);
        setAvatarUrl(optimized);
        onShowToast?.('Photo selected. Click "Save Profile" to update your portal avatar.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleProfileSave = (e) => {
    e.preventDefault();
    const initials = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    onUpdateProfile?.({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      avatarUrl,
      avatarInitials: initials || 'BN',
    });
    onShowToast?.('Admin profile details updated locally.');
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (!currPass || newPass.length < 8 || newPass !== confPass) {
      setPassMsg('Enter current password, minimum 8 chars for new password, and matching confirm field.');
      return;
    }
    setPassMsg('');
    setCurrPass('');
    setNewPass('');
    setConfPass('');
    onShowToast?.('Portal password updated in frontend preview.');
  };

  return (
    <div className="ad-center-wrap">
      <div className="ad-grid-2">
        <section className="ad-panel">
          <div className="ad-panel__head">
            <h2>Identity Details</h2>
            <div className="ad-actions-cell">
              <AdminStatusBadge status="active" label={adminUser?.role || 'Super Admin'} />
              <button type="button" className="ad-btn ad-btn--sm ad-btn--danger" onClick={onLogout}>
                <LogOut size={13} />
                <span>Logout</span>
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              marginBottom: '1.15rem',
            }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                style={{ width: 64, height: 64, borderRadius: '999px', objectFit: 'cover' }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '999px',
                  backgroundColor: 'var(--ad-accent)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.25rem',
                  fontWeight: 700,
                }}
              >
                {adminUser?.avatarInitials || 'BN'}
              </div>
            )}
            <div>
              <strong>{name}</strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--ad-text-muted)', marginBottom: 6 }}>
                {isVendorAdmin && adminUser?.storeName
                  ? `${adminUser.designation || 'Bookstore Owner'} · ${adminUser.storeName}`
                  : adminUser?.designation || 'Platform Administrator'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <label className="ad-btn ad-btn--sm ad-btn--pista" style={{ cursor: 'pointer' }}>
                  <Upload size={13} />
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={handlePhotoUpload}
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--sm ad-btn--ghost"
                    onClick={() => setAvatarUrl('')}
                  >
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <form className="ad-form-grid" onSubmit={handleProfileSave}>
            <div className="ad-field">
              <label>Admin Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="ad-field">
              <label>Phone Number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="ad-field ad-field--full">
              <label>Work Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="ad-field ad-field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="ad-btn ad-btn--primary">
                <Save size={14} />
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </section>

        <section className="ad-panel">
          <div className="ad-panel__head">
            <h2>Change Password &amp; Preferences</h2>
          </div>

          <form className="ad-form-grid" onSubmit={handlePasswordSubmit}>
            {passMsg && (
              <div className="ad-field ad-field--full" style={{ color: 'var(--ad-danger)', fontSize: '0.78rem' }}>
                {passMsg}
              </div>
            )}
            <div className="ad-field ad-field--full">
              <label>Current Password</label>
              <input
                type="password"
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                placeholder="Enter current password"
              />
            </div>
            <div className="ad-field">
              <label>New Password (min 8 chars)</label>
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New password"
              />
            </div>
            <div className="ad-field">
              <label>Confirm Password</label>
              <input
                type="password"
                value={confPass}
                onChange={(e) => setConfPass(e.target.value)}
                placeholder="Repeat new password"
              />
            </div>
            <div className="ad-field ad-field--full" style={{ gap: '0.55rem' }}>
              <label className="ad-switch-row">
                <span>
                  {isVendorAdmin
                    ? 'Instant Order & Low-Stock Desktop Alerts'
                    : 'Instant Vendor & Refund Desktop Alerts'}
                </span>
                <input
                  type="checkbox"
                  checked={notifyAlerts}
                  onChange={(e) => setNotifyAlerts(e.target.checked)}
                />
              </label>
              <label className="ad-switch-row">
                <span>
                  {isVendorAdmin
                    ? 'Weekly Store Sales & Payout Digest'
                    : 'Weekly Executive P&L Digest'}
                </span>
                <input
                  type="checkbox"
                  checked={digestMail}
                  onChange={(e) => setDigestMail(e.target.checked)}
                />
              </label>
            </div>
            <div className="ad-field ad-field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="ad-btn ad-btn--pista">
                <KeyRound size={14} />
                <span>Update Security Settings</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
