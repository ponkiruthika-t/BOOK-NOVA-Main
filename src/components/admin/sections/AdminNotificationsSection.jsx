import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck, Check, ArrowRight, Bell, CheckCircle2 } from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminSelectMenu,
} from '../AdminShared';

const NOTIF_TYPES = [
  { key: 'all', label: 'All Alerts' },
  { key: 'vendor_registration', label: 'Vendor Registrations' },
  { key: 'vendor_approval', label: 'Vendor Approvals' },
  { key: 'customer_order', label: 'Customer Orders' },
  { key: 'order_cancellation', label: 'Cancellations' },
  { key: 'refund_request', label: 'Refund Requests' },
  { key: 'vendor_payout', label: 'Vendor Payments' },
  { key: 'book_listing', label: 'Book Listings' },
  { key: 'platform_activity', label: 'Platform Activities' },
];

export function AdminNotificationsSection({
  notifications = [],
  onMarkRead,
  onMarkAllRead,
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [readFilter, setReadFilter] = useState('all'); // 'all' | 'unread' | 'read'
  const [activeNotif, setActiveNotif] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      if (readFilter === 'unread' && n.read) return false;
      if (readFilter === 'read' && !n.read) return false;
      if (!q) return true;
      return (
        String(n.title || '').toLowerCase().includes(q) ||
        String(n.message || '').toLowerCase().includes(q)
      );
    });
  }, [notifications, search, typeFilter, readFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Notification Centre</h2>
          <button
            type="button"
            className="ad-btn ad-btn--primary ad-btn--sm"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck size={14} />
            <span>Mark All as Read ({unreadCount})</span>
          </button>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Search alerts and operational activity..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AdminSelectMenu
            label="Filter alert category"
            icon={Bell}
            defaultVal="all"
            value={typeFilter}
            options={NOTIF_TYPES.map((t) => ({ value: t.key, label: t.label }))}
            onChange={setTypeFilter}
          />
          <AdminSelectMenu
            label="Filter read status"
            icon={CheckCircle2}
            defaultVal="all"
            value={readFilter}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'unread', label: 'Unread Only' },
              { value: 'read', label: 'Read Only' },
            ]}
            onChange={setReadFilter}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Alert</th>
                <th>Details</th>
                <th>Timestamp</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No notifications in this filter view.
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
                    <td style={{ maxWidth: 340, color: 'var(--ad-text-secondary)' }}>{n.message}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{n.timestamp}</td>
                    <td>
                      <AdminStatusBadge
                        status={n.read ? 'inactive' : 'active'}
                        label={n.read ? 'Read' : 'Unread'}
                      />
                    </td>
                    <td>
                      <div className="ad-actions-cell">
                        {!n.read && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--pista"
                            onClick={() => onMarkRead?.(n.id)}
                          >
                            <Check size={13} />
                            <span>Mark Read</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => {
                            onMarkRead?.(n.id);
                            const target = n.targetSection || 'overview';
                            navigate(target.startsWith('/') ? target : `/superadmin/${target}`);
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
                  const target = activeNotif.targetSection || 'overview';
                  setActiveNotif(null);
                  navigate(target.startsWith('/') ? target : `/superadmin/${target}`);
                }}
              >
                <span>Open Module</span>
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
