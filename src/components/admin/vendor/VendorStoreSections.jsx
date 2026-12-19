import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Star,
  MessageSquare,
  Save,
  Upload,
  Check,
  CheckCheck,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import { AdminStatusBadge, AdminModal } from '../AdminShared';

/* ============================================================================
   9. VENDOR REVIEWS & RATINGS (With Customer Review Replies)
   ============================================================================ */
export function VendorReviewsSection({ reviews = [], onReplyToReview }) {
  const [replyDrafts, setReplyDrafts] = useState({});

  return (
    <div className="ad-center-wrap">
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Customer Reviews ({reviews.length})</h2>
        </div>
        <div className="ad-activity-list">
          {reviews.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
              No customer book reviews posted for your store yet.
            </p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="ad-activity-item" style={{ flexDirection: 'column', gap: 10 }}>
                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{rev.bookName}</strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ad-text-muted)' }}>
                      Reviewed by {rev.customerName} on {rev.reviewDate}
                    </div>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#c5a267' }}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={i <= rev.rating ? 'currentColor' : 'none'}
                        strokeWidth={1.8}
                      />
                    ))}
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ad-text)' }}>
                  “{rev.comment}”
                </p>

                {rev.vendorReply ? (
                  <div
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.8rem',
                      borderRadius: 8,
                      backgroundColor: 'var(--ad-pista)',
                      fontSize: '0.78rem',
                    }}
                  >
                    <strong>Your Response:</strong> {rev.vendorReply}
                  </div>
                ) : (
                  <div style={{ width: '100%', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="ad-input"
                      style={{ flex: '1 1 180px', height: 34 }}
                      placeholder="Write a helpful store reply to this reader..."
                      value={replyDrafts[rev.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((p) => ({ ...p, [rev.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--primary"
                      onClick={() => {
                        const text = (replyDrafts[rev.id] || '').trim();
                        if (!text) return;
                        onReplyToReview?.(rev.id, text);
                      }}
                    >
                      <MessageSquare size={13} />
                      <span>Reply</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
   10. VENDOR STORE PROFILE
   ============================================================================ */
export function VendorStoreProfileSection({ vendor, onSaveProfile }) {
  const [form, setForm] = useState({
    storeName: vendor?.storeName || '',
    storeLogo: vendor?.storeLogo || '',
    storeDescription: vendor?.storeDescription || '',
    ownerName: vendor?.ownerName || '',
    email: vendor?.email || '',
    phone: vendor?.phone || '',
    address: vendor?.address || '',
    city: vendor?.city || '',
    state: vendor?.state || '',
    pincode: vendor?.pincode || '',
    bankAccountName: vendor?.bankAccountName || '',
    bankName: vendor?.bankName || '',
    bankAccountNo: vendor?.bankAccountNo || '',
    ifsc: vendor?.ifsc || '',
  });

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((p) => ({ ...p, storeLogo: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveProfile?.(form);
  };

  return (
    <div className="ad-center-wrap">
      <section className="ad-panel">
        <div className="ad-panel__head">
          <h2>Bookstore Identity &amp; Bank Details</h2>
          <AdminStatusBadge status={vendor?.status || 'active'} />
        </div>
        <form onSubmit={handleSubmit} className="ad-form-grid">
          <div className="ad-field ad-field--full">
            <label>Store Logo &amp; Bookstore Name</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              {form.storeLogo ? (
                <img
                  src={form.storeLogo}
                  alt={form.storeName}
                  style={{ width: 58, height: 58, borderRadius: 10, objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 10,
                    backgroundColor: 'var(--ad-accent)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 700,
                    fontSize: '1.1rem',
                  }}
                >
                  {(form.storeName || 'BN').slice(0, 2).toUpperCase()}
                </div>
              )}
              <label className="ad-btn ad-btn--sm ad-btn--pista" style={{ cursor: 'pointer' }}>
                <Upload size={13} />
                <span>Upload Store Logo</span>
                <input type="file" accept="image/*" hidden onChange={handleLogoUpload} />
              </label>
            </div>
          </div>

          <div className="ad-field">
            <label>Store Name</label>
            <input
              value={form.storeName}
              onChange={(e) => setForm((p) => ({ ...p, storeName: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>Owner Name</label>
            <input
              value={form.ownerName}
              onChange={(e) => setForm((p) => ({ ...p, ownerName: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>Contact Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>Contact Phone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div className="ad-field ad-field--full">
            <label>Store Description</label>
            <textarea
              rows={2}
              value={form.storeDescription}
              onChange={(e) => setForm((p) => ({ ...p, storeDescription: e.target.value }))}
            />
          </div>
          <div className="ad-field ad-field--full">
            <label>Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>City</label>
            <input
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>State &amp; Pincode</label>
            <input
              value={`${form.state} ${form.pincode}`}
              onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
            />
          </div>

          <div className="ad-field ad-field--full" style={{ marginTop: 8 }}>
            <strong style={{ fontSize: '0.88rem' }}>Bank &amp; Settlement Details</strong>
          </div>
          <div className="ad-field">
            <label>Beneficiary Name</label>
            <input
              value={form.bankAccountName}
              onChange={(e) => setForm((p) => ({ ...p, bankAccountName: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>Bank Name &amp; Branch</label>
            <input
              value={form.bankName}
              onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>Account Number</label>
            <input
              value={form.bankAccountNo}
              onChange={(e) => setForm((p) => ({ ...p, bankAccountNo: e.target.value }))}
            />
          </div>
          <div className="ad-field">
            <label>IFSC Code</label>
            <input
              value={form.ifsc}
              onChange={(e) => setForm((p) => ({ ...p, ifsc: e.target.value }))}
            />
          </div>

          <div className="ad-field ad-field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <button type="submit" className="ad-btn ad-btn--primary">
              <Save size={14} />
              <span>Save Store Profile</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

/* ============================================================================
   11. VENDOR NOTIFICATIONS + 12. VENDOR SETTINGS
   ============================================================================ */
export function VendorNotificationsSection({ notifications = [], onMarkRead, onMarkAllRead }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [activeNotif, setActiveNotif] = useState(null);
  const unread = notifications.filter((n) => !n.read).length;

  const filtered = notifications.filter((n) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(n.title || '').toLowerCase().includes(q) ||
      String(n.message || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="ad-center-wrap">
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Notifications</h2>
          <div className="ad-actions-cell">
            <input
              type="search"
              className="ad-input"
              style={{ width: 220, height: 34 }}
              placeholder="Search alerts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {unread > 0 && (
              <button
                type="button"
                className="ad-btn ad-btn--sm ad-btn--primary"
                onClick={onMarkAllRead}
              >
                <CheckCheck size={14} />
                <span>Mark All Read ({unread})</span>
              </button>
            )}
          </div>
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Alert</th>
                <th>Details</th>
                <th>Time</th>
                <th>Status</th>
                <th className="ad-th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.35rem' }}>
                    No notifications match your search.
                  </td>
                </tr>
              ) : (
                filtered.map((n) => (
                  <tr
                    key={n.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      onMarkRead?.(n.id);
                      setActiveNotif({ ...n, read: true });
                    }}
                  >
                    <td><strong>{n.title}</strong></td>
                    <td style={{ maxWidth: 320, color: 'var(--ad-text-secondary)' }}>{n.message}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{n.timestamp}</td>
                    <td>
                      <AdminStatusBadge
                        status={n.read ? 'inactive' : 'active'}
                        label={n.read ? 'Read' : 'Unread'}
                      />
                    </td>
                    <td className="ad-td-actions">
                      <div className="ad-actions-cell ad-actions-cell--center">
                        {!n.read && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--pista"
                            onClick={() => onMarkRead?.(n.id)}
                          >
                            <Check size={13} />
                            <span>Read</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => {
                            onMarkRead?.(n.id);
                            navigate(n.targetSection || '/vendor/overview');
                          }}
                        >
                          <span>Open</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AdminModal
        open={Boolean(activeNotif)}
        title={activeNotif?.title}
        subtitle={activeNotif?.timestamp}
        onClose={() => setActiveNotif(null)}
        maxWidth={480}
        footer={
          activeNotif && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setActiveNotif(null)}>
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => {
                  const target = activeNotif.targetSection || '/vendor/overview';
                  setActiveNotif(null);
                  navigate(target);
                }}
              >
                <span>Open Section</span>
                <ArrowRight size={14} />
              </button>
            </>
          )
        }
      >
        {activeNotif && (
          <div>
            <div style={{ marginBottom: '0.75rem' }}>
              <AdminStatusBadge
                status={activeNotif.read ? 'inactive' : 'active'}
                label={activeNotif.read ? 'Read' : 'Unread'}
              />
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.55, color: 'var(--ad-text-secondary)' }}>
              {activeNotif.message}
            </p>
          </div>
        )}
      </AdminModal>
    </div>
  );
}

export function VendorSettingsSection({ onShowToast }) {
  const [autoAcceptOrders, setAutoAcceptOrders] = useState(true);
  const [lowStockEmail, setLowStockEmail] = useState(true);
  const [vacationMode, setVacationMode] = useState(false);

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Vendor Account Settings</h1>
          <p>Manage store dispatch preferences, low-stock threshold alerts, and portal security.</p>
        </div>
      </div>

      <section className="ad-panel">
        <div className="ad-form-grid">
          <label className="ad-switch-row">
            <span>Auto-Confirm Prepaid Store Orders</span>
            <input
              type="checkbox"
              checked={autoAcceptOrders}
              onChange={(e) => setAutoAcceptOrders(e.target.checked)}
            />
          </label>
          <label className="ad-switch-row">
            <span>Email Alert When Stock Drops Below 10 Units</span>
            <input
              type="checkbox"
              checked={lowStockEmail}
              onChange={(e) => setLowStockEmail(e.target.checked)}
            />
          </label>
          <label className="ad-switch-row">
            <span>Store Vacation / Dispatch Pause Mode</span>
            <input
              type="checkbox"
              checked={vacationMode}
              onChange={(e) => setVacationMode(e.target.checked)}
            />
          </label>
        </div>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            onClick={() => onShowToast?.('Vendor account settings updated in preview.')}
          >
            <KeyRound size={14} />
            <span>Save Vendor Settings</span>
          </button>
        </div>
      </section>
    </div>
  );
}
