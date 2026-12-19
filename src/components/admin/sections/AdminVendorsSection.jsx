import React, { useMemo, useState } from 'react';
import {
  Eye,
  FileText,
  BarChart2,
  Check,
  X,
  Ban,
  Power,
  Plus,
  Pencil,
  Store,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminConfirmDialog,
  AdminPagination,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

const VENDOR_TABS = [
  { key: 'all', label: 'All Vendors' },
  { key: 'new_application', label: 'New Applications' },
  { key: 'pending_approval', label: 'Pending Approval' },
  { key: 'approved', label: 'Approved Vendors' },
  { key: 'active', label: 'Active Vendors' },
  { key: 'rejected', label: 'Rejected Vendors' },
  { key: 'suspended', label: 'Suspended Vendors' },
];

export function AdminVendorsSection({
  vendors = [],
  books = [],
  orders = [],
  onChangeVendorStatus,
  onSaveVendor,
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [inspectVendor, setInspectVendor] = useState(null);
  const [inspectTab, setInspectTab] = useState('profile'); // 'profile' | 'documents' | 'books' | 'orders' | 'performance'
  const [editVendor, setEditVendor] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      if (activeTab !== 'all' && v.status !== activeTab) return false;
      if (!q) return true;
      return (
        v.id.toLowerCase().includes(q) ||
        v.storeName.toLowerCase().includes(q) ||
        v.ownerName.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q)
      );
    });
  }, [vendors, activeTab, search]);

  const pageSize = 7;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openInspector = (vendor, tab = 'profile') => {
    setInspectVendor(vendor);
    setInspectTab(tab);
  };

  const openAddVendor = () => {
    setEditVendor({
      isNew: true,
      id: `VND-${Math.floor(1050 + Math.random() * 800)}`,
      storeName: '',
      ownerName: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      businessType: 'Both',
      categories: ['Literary Fiction'],
      gstin: '',
      registrationDate: new Date().toISOString().slice(0, 10),
      verificationStatus: 'Verified',
      status: 'active',
      commissionRate: 15,
      totalBooks: 0,
      totalOrders: 0,
      totalSales: 0,
      rating: 5.0,
      fulfillmentRate: 100,
      documents: [],
      monthlyPerformance: [0, 0, 0, 0, 0, 0],
    });
  };

  const askStatusChange = (vendor, nextStatus) => {
    const meta = {
      active: {
        title: `Approve & Activate ${vendor.storeName}`,
        message: `Approving "${vendor.storeName}" grants full Vendor Dashboard access and allows their listings to appear live.`,
        confirmLabel: 'Approve Vendor',
        tone: 'forest',
        requireReason: false,
      },
      rejected: {
        title: `Reject Application · ${vendor.storeName}`,
        message: `Confirm rejecting onboarding for "${vendor.storeName}". You can include a clear compliance note below.`,
        confirmLabel: 'Reject Application',
        tone: 'danger',
        requireReason: true,
      },
      suspended: {
        title: `Suspend Store · ${vendor.storeName}`,
        message: `Suspending "${vendor.storeName}" temporarily pauses their storefront listings and disbursements.`,
        confirmLabel: 'Suspend Vendor',
        tone: 'danger',
        requireReason: true,
      },
    }[nextStatus];
    setConfirmAction({ vendor, nextStatus, ...meta });
  };

  const vendorStatusOptions = VENDOR_TABS.map((tab) => {
    const count =
      tab.key === 'all'
        ? vendors.length
        : vendors.filter((v) => v.status === tab.key).length;
    return { value: tab.key, label: `${tab.label} (${count})` };
  });

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Vendor Management</h2>
          <button
            type="button"
            className="ad-btn ad-btn--primary ad-btn--sm"
            onClick={openAddVendor}
          >
            <Plus size={14} />
            <span>Add Vendor</span>
          </button>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 260px' }}
            placeholder="Search Vendor ID, store name, owner, email, or city..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter vendors by status"
            icon={Store}
            defaultVal="all"
            value={activeTab}
            options={vendorStatusOptions}
            onChange={(val) => {
              setActiveTab(val);
              setPage(1);
            }}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Vendor ID</th>
                <th>Store Name</th>
                <th>Owner Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Reg. Date</th>
                <th>Verification</th>
                <th>Store Status</th>
                <th>Books</th>
                <th>Orders</th>
                <th>Total Sales</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No vendors match this status filter.
                  </td>
                </tr>
              ) : (
                paged.map((v) => (
                  <tr
                    key={v.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      openInspector(v, 'profile');
                    }}
                  >
                    <td><strong>{v.id}</strong></td>
                    <td>
                      <strong>{v.storeName}</strong>
                      <div style={{ fontSize: '0.71rem', color: 'var(--ad-text-muted)' }}>
                        {v.city}, {v.state} · {v.businessType}
                      </div>
                    </td>
                    <td>{v.ownerName}</td>
                    <td>{v.email}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{v.phone}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{v.registrationDate}</td>
                    <td><AdminStatusBadge status={v.verificationStatus} /></td>
                    <td><AdminStatusBadge status={v.status} /></td>
                    <td>{v.totalBooks}</td>
                    <td>{v.totalOrders}</td>
                    <td><strong>{formatINR(v.totalSales)}</strong></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => openInspector(v, 'profile')}
                          title="View Vendor Profile"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => setEditVendor({ ...v, isNew: false })}
                          title="Edit Vendor"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--pista"
                          onClick={() => openInspector(v, 'documents')}
                          title="Review Business Documents"
                        >
                          <FileText size={13} />
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => openInspector(v, 'performance')}
                          title="View Vendor Performance"
                        >
                          <BarChart2 size={13} />
                        </button>
                        {(v.status === 'new_application' ||
                          v.status === 'pending_approval' ||
                          v.status === 'rejected' ||
                          v.status === 'approved') && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--primary"
                            onClick={() => askStatusChange(v, 'active')}
                            title="Approve Vendor"
                          >
                            <Check size={13} />
                            <span>Approve</span>
                          </button>
                        )}
                        {(v.status === 'new_application' ||
                          v.status === 'pending_approval') && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--danger"
                            onClick={() => askStatusChange(v, 'rejected')}
                            title="Reject Vendor"
                          >
                            <X size={13} />
                          </button>
                        )}
                        {v.status === 'active' && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--ghost"
                            onClick={() => askStatusChange(v, 'suspended')}
                            title="Suspend Vendor"
                          >
                            <Ban size={13} />
                            <span>Suspend</span>
                          </button>
                        )}
                        {v.status === 'suspended' && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--primary"
                            onClick={() => askStatusChange(v, 'active')}
                            title="Activate Vendor"
                          >
                            <Power size={13} />
                            <span>Activate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </section>

      {/* Vendor Detail / Documents / Performance Modal */}
      <AdminModal
        open={Boolean(inspectVendor)}
        title={inspectVendor ? `${inspectVendor.storeName} (${inspectVendor.id})` : ''}
        subtitle={
          inspectVendor
            ? `${inspectVendor.ownerName} · ${inspectVendor.email} · GSTIN: ${inspectVendor.gstin}`
            : ''
        }
        onClose={() => setInspectVendor(null)}
        maxWidth={740}
        footer={
          inspectVendor && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div className="ad-actions-cell">
                <button
                  type="button"
                  className="ad-btn ad-btn--pista"
                  onClick={() => {
                    const target = { ...inspectVendor, isNew: false };
                    setInspectVendor(null);
                    setEditVendor(target);
                  }}
                >
                  <Pencil size={14} />
                  <span>Edit Vendor</span>
                </button>
                {(inspectVendor.status === 'new_application' ||
                  inspectVendor.status === 'pending_approval') && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--danger"
                    onClick={() => {
                      const target = inspectVendor;
                      setInspectVendor(null);
                      askStatusChange(target, 'rejected');
                    }}
                  >
                    <X size={14} />
                    <span>Reject</span>
                  </button>
                )}
                {inspectVendor.status === 'active' && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--danger"
                    onClick={() => {
                      const target = inspectVendor;
                      setInspectVendor(null);
                      askStatusChange(target, 'suspended');
                    }}
                  >
                    <Ban size={14} />
                    <span>Suspend</span>
                  </button>
                )}
              </div>
              <div className="ad-actions-cell">
                <button
                  type="button"
                  className="ad-btn ad-btn--ghost"
                  onClick={() => setInspectVendor(null)}
                >
                  Close
                </button>
                {(inspectVendor.status === 'new_application' ||
                  inspectVendor.status === 'pending_approval' ||
                  inspectVendor.status === 'rejected' ||
                  inspectVendor.status === 'approved' ||
                  inspectVendor.status === 'suspended') && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--primary"
                    onClick={() => {
                      const target = inspectVendor;
                      setInspectVendor(null);
                      askStatusChange(target, 'active');
                    }}
                  >
                    {inspectVendor.status === 'suspended' ? <Power size={14} /> : <Check size={14} />}
                    <span>
                      {inspectVendor.status === 'suspended'
                        ? 'Activate Store'
                        : 'Approve & Activate Store'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )
        }
      >
        {inspectVendor && (
          <div>
            <div className="ad-tabs">
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'profile' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('profile')}
              >
                Vendor Profile
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'documents' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('documents')}
              >
                Documents ({inspectVendor.documents?.length || 0})
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'books' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('books')}
              >
                Vendor Books ({books.filter((b) => b.vendorId === inspectVendor.id).length})
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'orders' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('orders')}
              >
                Vendor Orders ({orders.filter((o) => o.vendorId === inspectVendor.id).length})
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'performance' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('performance')}
              >
                Vendor Sales
              </button>
            </div>

            {inspectTab === 'profile' && (
              <div className="ad-detail-kv">
                <div>
                  <span>Store &amp; Business Type</span>
                  <strong>
                    {inspectVendor.storeName} ({inspectVendor.businessType})
                  </strong>
                </div>
                <div>
                  <span>Authorized Person</span>
                  <strong>{inspectVendor.ownerName}</strong>
                </div>
                <div>
                  <span>Contact Info</span>
                  <strong>
                    {inspectVendor.phone} · {inspectVendor.email}
                  </strong>
                </div>
                <div>
                  <span>Business Address</span>
                  <strong>
                    {inspectVendor.address}, {inspectVendor.city}, {inspectVendor.state}{' '}
                    {inspectVendor.pincode}
                  </strong>
                </div>
                <div>
                  <span>Categories Sold</span>
                  <strong>{inspectVendor.categories?.join(', ')}</strong>
                </div>
                <div>
                  <span>Commission Rate</span>
                  <strong>{inspectVendor.commissionRate}% platform fee</strong>
                </div>
              </div>
            )}

            {inspectTab === 'documents' && (
              <div className="ad-activity-list">
                {(inspectVendor.documents || []).map((doc) => (
                  <div key={doc.name} className="ad-activity-item">
                    <div>
                      <strong>{doc.name}</strong>
                      <p>Document Type: {doc.type}</p>
                    </div>
                    <div className="ad-actions-cell">
                      <AdminStatusBadge status={doc.status} />
                      <button
                        type="button"
                        className="ad-btn ad-btn--sm ad-btn--pista"
                        onClick={() =>
                          onShowToast?.(`Verified document "${doc.name}" in preview.`)
                        }
                      >
                        Mark Verified
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {inspectTab === 'books' && (
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Book Title</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {books
                      .filter((b) => b.vendorId === inspectVendor.id)
                      .map((b) => (
                        <tr key={b.id}>
                          <td><strong>{b.bookName}</strong></td>
                          <td>{b.category}</td>
                          <td>{formatINR(b.sellingPrice)}</td>
                          <td>{b.availableQuantity}</td>
                          <td><AdminStatusBadge status={b.listingStatus} /></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {inspectTab === 'orders' && (
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Book</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders
                      .filter((o) => o.vendorId === inspectVendor.id)
                      .map((o) => (
                        <tr key={o.orderId}>
                          <td><strong>{o.orderId}</strong></td>
                          <td>{o.customer}</td>
                          <td>{o.book} × {o.quantity}</td>
                          <td>{formatINR(o.orderAmount)}</td>
                          <td><AdminStatusBadge status={o.orderStatus} /></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {inspectTab === 'performance' && (
              <div>
                <div className="ad-detail-kv">
                  <div>
                    <span>Lifetime Sales</span>
                    <strong>{formatINR(inspectVendor.totalSales)}</strong>
                  </div>
                  <div>
                    <span>Total Orders</span>
                    <strong>{inspectVendor.totalOrders} orders</strong>
                  </div>
                  <div>
                    <span>Fulfillment Rate</span>
                    <strong>{inspectVendor.fulfillmentRate}% on-time SLA</strong>
                  </div>
                    <div>
                      <span>Store Rating</span>
                      <strong>
                        {inspectVendor.rating ? `${inspectVendor.rating} / 5.0` : 'New Store'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(editVendor)}
        title={editVendor?.isNew ? 'Add New Vendor Bookstore' : `Edit Vendor · ${editVendor?.storeName}`}
        onClose={() => setEditVendor(null)}
        footer={
          <>
            <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setEditVendor(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="ad-btn ad-btn--primary"
              onClick={() => {
                if (!editVendor.storeName.trim() || !editVendor.ownerName.trim()) return;
                onSaveVendor?.(editVendor);
                setEditVendor(null);
              }}
            >
              Save Vendor
            </button>
          </>
        }
      >
        {editVendor && (
          <div className="ad-form-grid">
            <div className="ad-field">
              <label>Store Name *</label>
              <input
                value={editVendor.storeName}
                onChange={(e) => setEditVendor((p) => ({ ...p, storeName: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Owner Name *</label>
              <input
                value={editVendor.ownerName}
                onChange={(e) => setEditVendor((p) => ({ ...p, ownerName: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Email</label>
              <input
                type="email"
                value={editVendor.email}
                onChange={(e) => setEditVendor((p) => ({ ...p, email: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Phone</label>
              <input
                value={editVendor.phone}
                onChange={(e) => setEditVendor((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>City</label>
              <input
                value={editVendor.city}
                onChange={(e) => setEditVendor((p) => ({ ...p, city: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Commission (%)</label>
              <input
                type="number"
                value={editVendor.commissionRate}
                onChange={(e) =>
                  setEditVendor((p) => ({ ...p, commissionRate: Number(e.target.value) }))
                }
              />
            </div>
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        tone={confirmAction?.tone || 'forest'}
        requireReason={Boolean(confirmAction?.requireReason)}
        onCancel={() => setConfirmAction(null)}
        onConfirm={(reason) => {
          onChangeVendorStatus?.(
            confirmAction.vendor.id,
            confirmAction.nextStatus,
            reason
          );
          setConfirmAction(null);
        }}
      />
    </div>
  );
}
