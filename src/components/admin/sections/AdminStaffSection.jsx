import React, { useMemo, useState } from 'react';
import { UserPlus, Pencil, Power, ShieldCheck } from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminConfirmDialog,
  AdminSelectMenu,
} from '../AdminShared';
import { ALL_ADMIN_PERMISSIONS } from '../../../data/adminSampleData';

const STAFF_ROLES = [
  'Super Admin',
  'Admin',
  'Operations Lead',
  'Finance Officer',
  'Catalog Moderator',
  'Support Specialist',
];

export function AdminStaffSection({
  staff = [],
  staffActivity = [],
  onSaveStaffMember,
  onToggleStaffStatus,
}) {
  const [tab, setTab] = useState('accounts'); // 'accounts' | 'activity'
  const [search, setSearch] = useState('');
  const [viewStaff, setViewStaff] = useState(null);
  const [viewActivity, setViewActivity] = useState(null);
  const [editStaff, setEditStaff] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [formErr, setFormErr] = useState('');

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [staff, search]);

  const filteredActivity = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staffActivity;
    return staffActivity.filter(
      (a) =>
        a.staffName.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.target.toLowerCase().includes(q)
    );
  }, [staffActivity, search]);

  const liveViewStaff = viewStaff ? staff.find((s) => s.id === viewStaff.id) || viewStaff : null;

  const openAddModal = () => {
    setFormErr('');
    setEditStaff({
      isNew: true,
      id: `STF-${Math.floor(10 + Math.random() * 89)}`,
      name: '',
      email: '',
      role: 'Admin',
      permissions: ['manage_orders', 'manage_books'],
      status: 'Active',
      lastLogin: 'Never (Invited)',
    });
  };

  const togglePermission = (permKey) => {
    setEditStaff((prev) => {
      const exists = prev.permissions.includes(permKey);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((k) => k !== permKey)
          : [...prev.permissions, permKey],
      };
    });
  };

  const handleStaffSubmit = (e) => {
    e.preventDefault();
    if (!editStaff.name.trim() || !editStaff.email.trim()) {
      setFormErr('Staff Name and Work Email are required.');
      return;
    }
    if (!editStaff.email.includes('@')) {
      setFormErr('Enter a valid email address.');
      return;
    }
    onSaveStaffMember?.(editStaff);
    setEditStaff(null);
  };

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>{tab === 'accounts' ? 'Staff & Access Management' : 'Staff Activity Log'}</h2>
          {tab === 'accounts' && (
            <button type="button" className="ad-btn ad-btn--primary ad-btn--sm" onClick={openAddModal}>
              <UserPlus size={14} />
              <span>Add Admin Account</span>
            </button>
          )}
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder={
              tab === 'accounts'
                ? 'Search staff name, work email, or role...'
                : 'Search staff member, action, or module...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AdminSelectMenu
            label="Select staff view"
            icon={ShieldCheck}
            defaultVal="accounts"
            value={tab}
            options={[
              { value: 'accounts', label: `Staff Accounts (${staff.length})` },
              { value: 'activity', label: `Staff Activity (${staffActivity.length})` },
            ]}
            onChange={(val) => {
              setTab(val);
              setSearch('');
            }}
          />
        </div>

        {tab === 'accounts' ? (
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Staff Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Assigned Permissions</th>
                  <th>Account Status</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No staff records match your search.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((member) => (
                    <tr
                      key={member.id}
                      className="ad-row-clickable"
                      onClick={(e) => {
                        if (e.target.closest('button, a')) return;
                        setViewStaff(member);
                      }}
                    >
                      <td><strong>{member.name}</strong></td>
                      <td>{member.email}</td>
                      <td><AdminStatusBadge status="gold" label={member.role} /></td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 280 }}>
                          {member.permissions.map((perm) => {
                            const found = ALL_ADMIN_PERMISSIONS.find((p) => p.key === perm);
                            return (
                              <span key={perm} className="ad-badge ad-badge--neutral">
                                {found?.label || perm}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td><AdminStatusBadge status={member.status} /></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{member.lastLogin}</td>
                      <td>
                        <div className="ad-actions-cell">
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--pista"
                            onClick={() => {
                              setFormErr('');
                              setEditStaff({ ...member, isNew: false });
                            }}
                          >
                            <Pencil size={13} />
                            <span>Edit &amp; Permissions</span>
                          </button>
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--ghost"
                            onClick={() => setToggleTarget(member)}
                          >
                            <Power size={13} />
                            <span>{member.status === 'Active' ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Action</th>
                  <th>Module</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredActivity.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No staff activity matches your search.
                    </td>
                  </tr>
                ) : (
                  filteredActivity.map((act) => (
                    <tr
                      key={act.id}
                      className="ad-row-clickable"
                      onClick={() => setViewActivity(act)}
                    >
                      <td><strong>{act.staffName}</strong></td>
                      <td>{act.action}</td>
                      <td>{act.target}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{act.timestamp}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminModal
        open={Boolean(liveViewStaff)}
        title={liveViewStaff?.name}
        subtitle={liveViewStaff ? `${liveViewStaff.email} · ${liveViewStaff.role}` : ''}
        onClose={() => setViewStaff(null)}
        maxWidth={560}
        footer={
          liveViewStaff && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div className="ad-actions-cell">
                <button
                  type="button"
                  className="ad-btn ad-btn--pista"
                  onClick={() => {
                    const target = { ...liveViewStaff, isNew: false };
                    setViewStaff(null);
                    setFormErr('');
                    setEditStaff(target);
                  }}
                >
                  <Pencil size={14} />
                  <span>Edit &amp; Permissions</span>
                </button>
                <button
                  type="button"
                  className="ad-btn ad-btn--ghost"
                  onClick={() => {
                    const target = liveViewStaff;
                    setViewStaff(null);
                    setToggleTarget(target);
                  }}
                >
                  <Power size={14} />
                  <span>{liveViewStaff.status === 'Active' ? 'Deactivate' : 'Activate'}</span>
                </button>
              </div>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setViewStaff(null)}>
                Close
              </button>
            </div>
          )
        }
      >
        {liveViewStaff && (
          <div>
            <div className="ad-detail-kv">
              <div><span>Portal Role</span><AdminStatusBadge status="gold" label={liveViewStaff.role} /></div>
              <div><span>Account Status</span><AdminStatusBadge status={liveViewStaff.status} /></div>
              <div><span>Work Email</span><strong>{liveViewStaff.email}</strong></div>
              <div><span>Last Login</span><strong>{liveViewStaff.lastLogin}</strong></div>
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: 'var(--ad-text-muted)', marginBottom: 6 }}>
                Assigned Permissions
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {liveViewStaff.permissions.map((perm) => {
                  const found = ALL_ADMIN_PERMISSIONS.find((p) => p.key === perm);
                  return (
                    <span key={perm} className="ad-badge ad-badge--neutral">
                      {found?.label || perm}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(viewActivity)}
        title={viewActivity?.action}
        subtitle={viewActivity ? `${viewActivity.staffName} · ${viewActivity.timestamp}` : ''}
        onClose={() => setViewActivity(null)}
        maxWidth={460}
      >
        {viewActivity && (
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div><span>Staff Member</span><strong>{viewActivity.staffName}</strong></div>
            <div><span>Target Module</span><strong>{viewActivity.target}</strong></div>
            <div><span>Timestamp</span><strong>{viewActivity.timestamp}</strong></div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(editStaff)}
        title={editStaff?.isNew ? 'Add Admin Staff Account' : `Manage Access · ${editStaff?.name}`}
        subtitle="Frontend UI preview only — role & permission assignments update local dashboard state."
        onClose={() => setEditStaff(null)}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setEditStaff(null)}
            >
              Cancel
            </button>
            <button type="submit" form="ad-staff-form" className="ad-btn ad-btn--primary">
              Save Staff Account
            </button>
          </>
        }
      >
        {editStaff && (
          <form id="ad-staff-form" className="ad-form-grid" onSubmit={handleStaffSubmit}>
            {formErr && (
              <div className="ad-field ad-field--full" style={{ color: 'var(--ad-danger)', fontSize: '0.8rem' }}>
                {formErr}
              </div>
            )}
            <div className="ad-field">
              <label>Staff Full Name *</label>
              <input
                value={editStaff.name}
                onChange={(e) => setEditStaff((p) => ({ ...p, name: e.target.value }))}
                placeholder="Kavita Krishnan"
              />
            </div>
            <div className="ad-field">
              <label>Work Email *</label>
              <input
                type="email"
                value={editStaff.email}
                onChange={(e) => setEditStaff((p) => ({ ...p, email: e.target.value }))}
                placeholder="kavita@booknova.in"
              />
            </div>
            <div className="ad-field">
              <label>Portal Role</label>
              <select
                value={editStaff.role}
                onChange={(e) => setEditStaff((p) => ({ ...p, role: e.target.value }))}
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="ad-field">
              <label>Account Status</label>
              <select
                value={editStaff.status}
                onChange={(e) => setEditStaff((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="ad-field ad-field--full">
              <label>Assigned Permissions</label>
              <div className="ad-form-grid" style={{ marginTop: 4 }}>
                {ALL_ADMIN_PERMISSIONS.map((perm) => (
                  <label key={perm.key} className="ad-switch-row" style={{ cursor: 'pointer' }}>
                    <span>{perm.label}</span>
                    <input
                      type="checkbox"
                      checked={editStaff.permissions.includes(perm.key)}
                      onChange={() => togglePermission(perm.key)}
                    />
                  </label>
                ))}
              </div>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(toggleTarget)}
        title={`${toggleTarget?.status === 'Active' ? 'Deactivate' : 'Activate'} Staff Account`}
        message={
          toggleTarget
            ? `Change status for "${toggleTarget.name}" (${toggleTarget.role}) to ${
                toggleTarget.status === 'Active' ? 'Inactive' : 'Active'
              }?`
            : ''
        }
        confirmLabel="Confirm Status Change"
        tone={toggleTarget?.status === 'Active' ? 'danger' : 'forest'}
        onCancel={() => setToggleTarget(null)}
        onConfirm={() => {
          onToggleStaffStatus?.(toggleTarget.id);
          setToggleTarget(null);
        }}
      />
    </div>
  );
}
