import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Power } from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminConfirmDialog,
  AdminStatCard,
} from '../AdminShared';
import { Tag, Percent, Users } from 'lucide-react';
import { formatINR } from '../../../data/books';

export function AdminOffersSection({
  offers = [],
  categories = [],
  vendors = [],
  onSaveOffer,
  onToggleOfferStatus,
  onDeleteOffer,
}) {
  const [tab, setTab] = useState('active'); // 'active' | 'upcoming' | 'expired' | 'all'
  const [editOffer, setEditOffer] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formErr, setFormErr] = useState('');

  const filtered = useMemo(() => {
    if (tab === 'all') return offers;
    if (tab === 'active') return offers.filter((o) => o.status === 'active' || o.status === 'inactive');
    return offers.filter((o) => o.status === tab);
  }, [offers, tab]);

  const totalRedemptions = offers.reduce((s, o) => s + Number(o.usedCount || 0), 0);

  const openCreateModal = () => {
    setFormErr('');
    setEditOffer({
      isNew: true,
      id: `OFF-${Math.floor(20 + Math.random() * 80)}`,
      title: '',
      code: '',
      offerKind: 'Discount Coupon',
      discountType: 'percentage',
      discountValue: 15,
      scope: 'All Categories',
      targetName: 'Marketplace-Wide',
      minOrderValue: 499,
      startDate: '2026-12-12',
      expiryDate: '2027-02-28',
      usageLimit: 500,
      usedCount: 0,
      status: 'active',
    });
  };

  const handleOfferSubmit = (e) => {
    e.preventDefault();
    if (!editOffer.title.trim() || !editOffer.code.trim()) {
      setFormErr('Offer title and coupon code are required.');
      return;
    }
    if (Number(editOffer.discountValue) <= 0) {
      setFormErr('Discount value must be positive.');
      return;
    }
    onSaveOffer?.({
      ...editOffer,
      code: editOffer.code.trim().toUpperCase(),
    });
    setEditOffer(null);
  };

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Offers &amp; Promotions Management</h1>
          <p>
            Configure discount coupons, category/vendor campaigns, seasonal deals, minimum order
            values, and redemption caps.
          </p>
        </div>
        <button type="button" className="ad-btn ad-btn--primary" onClick={openCreateModal}>
          <Plus size={15} />
          <span>Create Offer</span>
        </button>
      </div>

      <div className="ad-kpi-grid">
        <AdminStatCard
          icon={Tag}
          label="Active & Scheduled Campaigns"
          value={offers.filter((o) => o.status === 'active' || o.status === 'upcoming').length}
          tone="forest"
        />
        <AdminStatCard
          icon={Users}
          label="Total Coupon Redemptions"
          value={totalRedemptions.toLocaleString('en-IN')}
          tone="pista"
        />
        <AdminStatCard
          icon={Percent}
          label="Top Performing Code"
          value="AUTUMN20"
          subtext="745 uses recorded"
        />
      </div>

      <div className="ad-tabs">
        {[
          { key: 'active', label: 'Active Offers' },
          { key: 'upcoming', label: 'Upcoming Offers' },
          { key: 'expired', label: 'Expired Offers' },
          { key: 'all', label: 'All Offers' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`ad-tab ${tab === t.key ? 'is-active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            <span>{t.label}</span>
            <span className="ad-tab__count">
              {t.key === 'all'
                ? offers.length
                : t.key === 'active'
                ? offers.filter((o) => o.status === 'active' || o.status === 'inactive').length
                : offers.filter((o) => o.status === t.key).length}
            </span>
          </button>
        ))}
      </div>

      <section className="ad-panel">
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Offer &amp; Coupon Code</th>
                <th>Type</th>
                <th>Discount</th>
                <th>Scope / Target</th>
                <th>Min Order</th>
                <th>Validity Dates</th>
                <th>Usage Stats</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => {
                const usagePct = Math.min(
                  100,
                  Math.round((o.usedCount / Math.max(1, o.usageLimit)) * 100)
                );
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.code}</strong>
                      <div style={{ fontSize: '0.73rem', color: 'var(--ad-text-muted)' }}>
                        {o.title}
                      </div>
                    </td>
                    <td>{o.offerKind}</td>
                    <td>
                      <strong>
                        {o.discountType === 'percentage'
                          ? `${o.discountValue}% OFF`
                          : `${formatINR(o.discountValue)} OFF`}
                      </strong>
                    </td>
                    <td>
                      {o.scope}: <strong>{o.targetName}</strong>
                    </td>
                    <td>{formatINR(o.minOrderValue)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {o.startDate} → {o.expiryDate}
                    </td>
                    <td>
                      <div style={{ minWidth: 110 }}>
                        <small>{o.usedCount} / {o.usageLimit} ({usagePct}%)</small>
                        <div className="ad-hbar-track" style={{ marginTop: 4 }}>
                          <div
                            className="ad-hbar-fill"
                            style={{ width: `${usagePct}%`, backgroundColor: 'var(--ad-accent)' }}
                          />
                        </div>
                      </div>
                    </td>
                    <td><AdminStatusBadge status={o.status} /></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => {
                            setFormErr('');
                            setEditOffer({ ...o, isNew: false });
                          }}
                          title="Edit Offer"
                        >
                          <Pencil size={13} />
                        </button>
                        {o.status !== 'expired' && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--pista"
                            onClick={() => onToggleOfferStatus?.(o.id)}
                            title={o.status === 'active' ? 'Deactivate' : 'Activate'}
                          >
                            <Power size={13} />
                            <span>{o.status === 'active' ? 'Pause' : 'Activate'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--danger"
                          onClick={() => setDeleteTarget(o)}
                          title="Delete Offer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <AdminModal
        open={Boolean(editOffer)}
        title={editOffer?.isNew ? 'Create New Promotional Offer' : 'Edit Promotional Offer'}
        onClose={() => setEditOffer(null)}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setEditOffer(null)}
            >
              Cancel
            </button>
            <button type="submit" form="ad-offer-form" className="ad-btn ad-btn--primary">
              Save Offer
            </button>
          </>
        }
      >
        {editOffer && (
          <form id="ad-offer-form" className="ad-form-grid" onSubmit={handleOfferSubmit}>
            {formErr && (
              <div className="ad-field ad-field--full" style={{ color: 'var(--ad-danger)', fontSize: '0.8rem' }}>
                {formErr}
              </div>
            )}
            <div className="ad-field">
              <label>Offer Title *</label>
              <input
                value={editOffer.title}
                onChange={(e) => setEditOffer((p) => ({ ...p, title: e.target.value }))}
                placeholder="Summer Collector Reading Offer"
              />
            </div>
            <div className="ad-field">
              <label>Coupon Code *</label>
              <input
                value={editOffer.code}
                onChange={(e) => setEditOffer((p) => ({ ...p, code: e.target.value }))}
                placeholder="BOOKNOVA20"
              />
            </div>
            <div className="ad-field">
              <label>Offer Type</label>
              <select
                value={editOffer.offerKind}
                onChange={(e) => setEditOffer((p) => ({ ...p, offerKind: e.target.value }))}
              >
                <option value="Discount Coupon">Discount Coupon</option>
                <option value="Seasonal Promotion">Seasonal Promotion</option>
                <option value="Category-Based Offer">Category-Based Offer</option>
                <option value="Vendor-Specific Offer">Vendor-Specific Offer</option>
              </select>
            </div>
            <div className="ad-field">
              <label>Discount Calculation</label>
              <select
                value={editOffer.discountType}
                onChange={(e) => setEditOffer((p) => ({ ...p, discountType: e.target.value }))}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
            </div>
            <div className="ad-field">
              <label>Discount Value</label>
              <input
                type="number"
                value={editOffer.discountValue}
                onChange={(e) =>
                  setEditOffer((p) => ({ ...p, discountValue: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Minimum Order Value (₹)</label>
              <input
                type="number"
                value={editOffer.minOrderValue}
                onChange={(e) =>
                  setEditOffer((p) => ({ ...p, minOrderValue: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Target Scope</label>
              <select
                value={editOffer.scope}
                onChange={(e) => {
                  const sc = e.target.value;
                  const targetName =
                    sc === 'Category'
                      ? categories[0]?.name || 'Literary Fiction'
                      : sc === 'Vendor'
                      ? vendors[0]?.storeName || 'Leaf & Spine Press'
                      : 'Marketplace-Wide';
                  setEditOffer((p) => ({ ...p, scope: sc, targetName }));
                }}
              >
                <option value="All Categories">All Categories</option>
                <option value="Category">Category</option>
                <option value="Vendor">Vendor</option>
              </select>
            </div>
            <div className="ad-field">
              <label>Target Entity</label>
              {editOffer.scope === 'Category' ? (
                <select
                  value={editOffer.targetName}
                  onChange={(e) => setEditOffer((p) => ({ ...p, targetName: e.target.value }))}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              ) : editOffer.scope === 'Vendor' ? (
                <select
                  value={editOffer.targetName}
                  onChange={(e) => setEditOffer((p) => ({ ...p, targetName: e.target.value }))}
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.storeName}>{v.storeName}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={editOffer.targetName}
                  onChange={(e) => setEditOffer((p) => ({ ...p, targetName: e.target.value }))}
                />
              )}
            </div>
            <div className="ad-field">
              <label>Start Date</label>
              <input
                type="date"
                value={editOffer.startDate}
                onChange={(e) => setEditOffer((p) => ({ ...p, startDate: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Expiry Date</label>
              <input
                type="date"
                value={editOffer.expiryDate}
                onChange={(e) => setEditOffer((p) => ({ ...p, expiryDate: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Usage Limit</label>
              <input
                type="number"
                value={editOffer.usageLimit}
                onChange={(e) =>
                  setEditOffer((p) => ({ ...p, usageLimit: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Campaign Status</label>
              <select
                value={editOffer.status}
                onChange={(e) => setEditOffer((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="active">Active</option>
                <option value="upcoming">Upcoming</option>
                <option value="inactive">Inactive</option>
                <option value="expired">Expired</option>
              </select>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Offer"
        message={
          deleteTarget
            ? `Delete promotional code "${deleteTarget.code}" (${deleteTarget.title})?`
            : ''
        }
        confirmLabel="Delete Offer"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          onDeleteOffer?.(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
