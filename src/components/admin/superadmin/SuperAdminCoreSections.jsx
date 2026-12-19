import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Eye,
  Trash2,
  Ban,
  Check,
  UserCheck,
  Globe,
  Star,
  EyeOff,
  RotateCcw,
  MessageSquareWarning,
  CheckCircle2,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminConfirmDialog,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

/* ============================================================================
   CUSTOMER MANAGEMENT (View, Search/Filter, Order History, Block/Unblock)
   ============================================================================ */
export function SuperAdminCustomersSection({
  customers = [],
  orders = [],
  onToggleBlockCustomer,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewCustomer, setViewCustomer] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const customerOrders = viewCustomer
    ? orders.filter(
        (o) =>
          o.customerId === viewCustomer.id ||
          o.customerEmail === viewCustomer.email
      )
    : [];

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Customer Management</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Search customer name, email, city, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AdminSelectMenu
            label="Filter customers by status"
            icon={CheckCircle2}
            defaultVal="All"
            value={statusFilter}
            options={[
              { value: 'All', label: 'All Customers' },
              { value: 'Active', label: 'Active' },
              { value: 'Blocked', label: 'Blocked' },
            ]}
            onChange={setStatusFilter}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>ID</th>
                <th>Customer Name</th>
                <th>Email &amp; Phone</th>
                <th>City</th>
                <th>Orders</th>
                <th>Total Spent</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No customers match your search.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setViewCustomer(c);
                    }}
                  >
                    <td><strong>{c.id}</strong></td>
                    <td><strong>{c.name}</strong></td>
                    <td>
                      <div>{c.email}</div>
                      <small style={{ color: 'var(--ad-text-muted)' }}>{c.phone}</small>
                    </td>
                    <td>{c.city}</td>
                    <td>{c.ordersCount}</td>
                    <td><strong>{formatINR(c.totalSpent)}</strong></td>
                    <td><AdminStatusBadge status={c.status} /></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--pista"
                          onClick={() => setViewCustomer(c)}
                        >
                          <Eye size={13} />
                          <span>Details &amp; Orders</span>
                        </button>
                        <button
                          type="button"
                          className={`ad-btn ad-btn--sm ${
                            c.status === 'Blocked' ? 'ad-btn--primary' : 'ad-btn--danger'
                          }`}
                          onClick={() => setBlockTarget(c)}
                        >
                          {c.status === 'Blocked' ? (
                            <>
                              <UserCheck size={13} />
                              <span>Unblock</span>
                            </>
                          ) : (
                            <>
                              <Ban size={13} />
                              <span>Block</span>
                            </>
                          )}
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
        open={Boolean(viewCustomer)}
        title={viewCustomer ? `${viewCustomer.name} (${viewCustomer.id})` : ''}
        subtitle={
          viewCustomer
            ? `Joined ${viewCustomer.joinedDate} · ${viewCustomer.city}`
            : ''
        }
        onClose={() => setViewCustomer(null)}
        maxWidth={680}
        footer={
          viewCustomer && (
            <>
              <button
                type="button"
                className="ad-btn ad-btn--ghost"
                onClick={() => setViewCustomer(null)}
              >
                Close
              </button>
              <button
                type="button"
                className={`ad-btn ${viewCustomer.status === 'Blocked' ? 'ad-btn--primary' : 'ad-btn--danger'}`}
                onClick={() => {
                  const target = viewCustomer;
                  setViewCustomer(null);
                  setBlockTarget(target);
                }}
              >
                {viewCustomer.status === 'Blocked' ? (
                  <>
                    <UserCheck size={14} />
                    <span>Unblock Account</span>
                  </>
                ) : (
                  <>
                    <Ban size={14} />
                    <span>Block Account</span>
                  </>
                )}
              </button>
            </>
          )
        }
      >
        {viewCustomer && (
          <div>
            <div className="ad-detail-kv">
              <div><span>Email</span><strong>{viewCustomer.email}</strong></div>
              <div><span>Phone</span><strong>{viewCustomer.phone}</strong></div>
              <div><span>Orders Completed</span><strong>{viewCustomer.ordersCount}</strong></div>
              <div><span>Lifetime Spend</span><strong>{formatINR(viewCustomer.totalSpent)}</strong></div>
            </div>
            <h4 style={{ margin: '0 0 0.6rem', fontSize: '0.88rem' }}>Order History</h4>
            {customerOrders.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.82rem' }}>
                No recent sample orders tied to this customer ID.
              </p>
            ) : (
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Book</th>
                      <th>Vendor</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerOrders.map((o) => (
                      <tr key={o.orderId}>
                        <td><strong>{o.orderId}</strong></td>
                        <td>{o.book} × {o.quantity}</td>
                        <td>{o.vendor}</td>
                        <td>{formatINR(o.orderAmount)}</td>
                        <td><AdminStatusBadge status={o.orderStatus} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(blockTarget)}
        title={`${blockTarget?.status === 'Blocked' ? 'Unblock' : 'Block'} Customer`}
        message={
          blockTarget
            ? `Update account access for "${blockTarget.name}" (${blockTarget.email})?`
            : ''
        }
        confirmLabel={blockTarget?.status === 'Blocked' ? 'Unblock Account' : 'Block Account'}
        tone={blockTarget?.status === 'Blocked' ? 'forest' : 'danger'}
        onCancel={() => setBlockTarget(null)}
        onConfirm={() => {
          onToggleBlockCustomer?.(blockTarget.id);
          setBlockTarget(null);
        }}
      />
    </div>
  );
}

/* ============================================================================
   CATEGORY & SUBCATEGORY MANAGEMENT
   ============================================================================ */
export function SuperAdminCategoriesSection({
  categories = [],
  books = [],
  onSaveCategories,
  onShowToast,
}) {
  const [search, setSearch] = useState('');
  const [editCat, setEditCat] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [subInput, setSubInput] = useState('');

  const filteredCats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        (cat.subcategories || []).some((sub) => sub.toLowerCase().includes(q))
    );
  }, [categories, search]);

  const handleSave = (e) => {
    e.preventDefault();
    if (!editCat.name.trim()) return;
    const slug = editCat.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const cleanCat = { ...editCat, name: editCat.name.trim(), slug };
    const exists = categories.some((c) => c.id === cleanCat.id);
    const next = exists
      ? categories.map((c) => (c.id === cleanCat.id ? cleanCat : c))
      : [...categories, cleanCat];
    onSaveCategories?.(next);
    onShowToast?.(`Category "${cleanCat.name}" saved.`);
    setEditCat(null);
  };

  const addSubcategory = () => {
    const val = subInput.trim();
    if (!val) return;
    setEditCat((p) => ({
      ...p,
      subcategories: p.subcategories.includes(val)
        ? p.subcategories
        : [...p.subcategories, val],
    }));
    setSubInput('');
  };

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Category &amp; Subcategory Management</h2>
          <button
            type="button"
            className="ad-btn ad-btn--primary ad-btn--sm"
            onClick={() =>
              setEditCat({
                id: `cat-${Date.now()}`,
                name: '',
                active: true,
                subcategories: [],
              })
            }
          >
            <Plus size={14} />
            <span>Add Category</span>
          </button>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Search category or subcategory..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Category Name</th>
                <th>Subcategories</th>
                <th>Books Count</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCats.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No categories match your search.
                  </td>
                </tr>
              ) : (
                filteredCats.map((cat) => (
                  <tr
                    key={cat.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setEditCat({
                        ...cat,
                        subcategories: [...(cat.subcategories || [])],
                      });
                    }}
                  >
                    <td><strong>{cat.name}</strong></td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {(cat.subcategories || []).length === 0 ? (
                          <small style={{ color: 'var(--ad-text-muted)' }}>None added</small>
                        ) : (
                          cat.subcategories.map((sub) => (
                            <span key={sub} className="ad-badge ad-badge--neutral">
                              {sub}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td>{books.filter((b) => b.category === cat.name).length}</td>
                    <td><AdminStatusBadge status={cat.active ? 'active' : 'inactive'} /></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--pista"
                          onClick={() =>
                            setEditCat({
                              ...cat,
                              subcategories: [...(cat.subcategories || [])],
                            })
                          }
                        >
                          <Pencil size={13} />
                          <span>Edit &amp; Subcategories</span>
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--danger"
                          onClick={() => setDeleteTarget(cat)}
                        >
                          <Trash2 size={13} />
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
        open={Boolean(editCat)}
        title={editCat?.name ? `Edit · ${editCat.name}` : 'Create Category'}
        subtitle={
          editCat?.name
            ? `${books.filter((b) => b.category === editCat.name).length} books currently mapped`
            : ''
        }
        onClose={() => setEditCat(null)}
        footer={
          editCat && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                {categories.some((c) => c.id === editCat.id) && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--danger"
                    onClick={() => {
                      const target = editCat;
                      setEditCat(null);
                      setDeleteTarget(target);
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Delete Category</span>
                  </button>
                )}
              </div>
              <div className="ad-actions-cell">
                <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setEditCat(null)}>
                  Cancel
                </button>
                <button type="submit" form="sa-cat-form" className="ad-btn ad-btn--primary">
                  Save Category
                </button>
              </div>
            </div>
          )
        }
      >
        {editCat && (
          <form id="sa-cat-form" className="ad-form-grid" onSubmit={handleSave}>
            <div className="ad-field">
              <label>Category Name *</label>
              <input
                required
                value={editCat.name}
                onChange={(e) => setEditCat((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Cultural History"
              />
            </div>
            <div className="ad-field">
              <label>Visibility Status</label>
              <select
                value={editCat.active ? 'active' : 'inactive'}
                onChange={(e) =>
                  setEditCat((p) => ({ ...p, active: e.target.value === 'active' }))
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Hidden</option>
              </select>
            </div>
            <div className="ad-field ad-field--full">
              <label>Manage Subcategories</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  style={{ flex: '1 1 180px' }}
                  value={subInput}
                  onChange={(e) => setSubInput(e.target.value)}
                  placeholder="Add subcategory name..."
                />
                <button
                  type="button"
                  className="ad-btn ad-btn--pista"
                  onClick={addSubcategory}
                >
                  Add
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {(editCat.subcategories || []).map((sub) => (
                  <span
                    key={sub}
                    className="ad-badge ad-badge--gold"
                    style={{ gap: 6 }}
                  >
                    <span>{sub}</span>
                    <button
                      type="button"
                      style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
                      onClick={() =>
                        setEditCat((p) => ({
                          ...p,
                          subcategories: p.subcategories.filter((s) => s !== sub),
                        }))
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" from categories? Existing books remain safely categorized.`
            : ''
        }
        confirmLabel="Delete Category"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          onSaveCategories?.(categories.filter((c) => c.id !== deleteTarget.id));
          onShowToast?.(`Category "${deleteTarget.name}" removed.`);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

/* ============================================================================
   WEBSITE CONTENT MANAGEMENT (Banners, Featured, Trending, New Arrivals, Offers)
   ============================================================================ */
export function SuperAdminWebsiteContentSection({
  siteContent,
  onSaveSiteContent,
  books = [],
  onToggleBookFlag,
  offers = [],
  onSaveOffer,
  onDeleteOffer,
}) {
  const [tab, setTab] = useState('banners'); // 'banners' | 'curation' | 'offers' | 'sections'
  const [search, setSearch] = useState('');
  const [contentForm, setContentForm] = useState(siteContent);
  const [offerModal, setOfferModal] = useState(null);
  const [inspectOffer, setInspectOffer] = useState(null);
  const [curationBookId, setCurationBookId] = useState(null);

  const publishedBooks = books.filter((b) => b.listingStatus === 'published');
  const filteredPublished = publishedBooks.filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b.bookName.toLowerCase().includes(q) ||
      String(b.vendorName || '').toLowerCase().includes(q)
    );
  });

  const filteredOffers = offers.filter((o) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return o.code.toLowerCase().includes(q) || o.title.toLowerCase().includes(q);
  });

  const liveCurationBook = curationBookId
    ? books.find((b) => b.id === curationBookId) || null
    : null;

  const handleSaveContent = (e) => {
    e.preventDefault();
    onSaveSiteContent?.(contentForm);
  };

  return (
    <div className="ad-center-wrap">
      <div className="ad-tabs" style={{ justifyContent: 'center', marginBottom: '1.1rem' }}>
        {[
          { key: 'banners', label: 'Homepage Banners' },
          { key: 'curation', label: 'Featured, Trending & Arrivals' },
          { key: 'offers', label: `Promotional Offers (${offers.length})` },
          { key: 'sections', label: 'Homepage Sections' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`ad-tab ${tab === t.key ? 'is-active' : ''}`}
            onClick={() => {
              setTab(t.key);
              setSearch('');
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'banners' && (
        <section className="ad-panel ad-dir-card">
          <h2 className="ad-dir-card__title">Homepage Banners &amp; Hero Copy</h2>
          <form onSubmit={handleSaveContent} className="ad-form-grid">
            <div className="ad-field ad-field--full">
              <label className="ad-switch-row">
                <span>Display Top Announcement Promotional Strip on Storefront</span>
                <input
                  type="checkbox"
                  checked={contentForm.promoBannerEnabled}
                  onChange={(e) =>
                    setContentForm((p) => ({ ...p, promoBannerEnabled: e.target.checked }))
                  }
                />
              </label>
            </div>
            <div className="ad-field ad-field--full">
              <label>Homepage Banner Text</label>
              <input
                value={contentForm.promoBannerText}
                onChange={(e) =>
                  setContentForm((p) => ({ ...p, promoBannerText: e.target.value }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Hero Headline</label>
              <input
                value={contentForm.heroHeadline}
                onChange={(e) =>
                  setContentForm((p) => ({ ...p, heroHeadline: e.target.value }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Hero Subtitle</label>
              <input
                value={contentForm.heroSubtitle}
                onChange={(e) =>
                  setContentForm((p) => ({ ...p, heroSubtitle: e.target.value }))
                }
              />
            </div>
            <div className="ad-field ad-field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="ad-btn ad-btn--primary">
                <Globe size={14} />
                <span>Apply to Customer Storefront</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'curation' && (
        <section className="ad-panel ad-panel--compact">
          <div className="ad-toolbar ad-toolbar--compact">
            <input
              type="search"
              className="ad-input"
              style={{ flex: '1 1 240px' }}
              placeholder="Search published book title or vendor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Published Book</th>
                  <th>Vendor</th>
                  <th>Featured Hero</th>
                  <th>Trending</th>
                  <th>New Arrivals</th>
                  <th>Bestseller</th>
                </tr>
              </thead>
              <tbody>
                {filteredPublished.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No published books match your search.
                    </td>
                  </tr>
                ) : (
                  filteredPublished.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="ad-book-cell ad-book-cell--compact">
                          <img src={b.coverImage} alt={b.bookName} className="ad-book-thumb" />
                          <strong>{b.bookName}</strong>
                        </div>
                      </td>
                      <td>{b.vendorName}</td>
                      {['featured', 'trending', 'isNew', 'bestseller'].map((flag) => (
                        <td key={flag}>
                          <button
                            type="button"
                            className={`ad-btn ad-btn--sm ${
                              b[flag] ? 'ad-btn--primary' : 'ad-btn--ghost'
                            }`}
                            onClick={() => onToggleBookFlag?.(b.id, flag)}
                          >
                            {b[flag] ? 'Enabled' : 'Off'}
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'offers' && (
        <section className="ad-panel ad-panel--compact">
          <div className="ad-panel__head">
            <h2>Active Storefront Promotions</h2>
            <button
              type="button"
              className="ad-btn ad-btn--primary ad-btn--sm"
              onClick={() =>
                setOfferModal({
                  id: `OFF-${Date.now()}`,
                  title: '',
                  code: '',
                  offerKind: 'Seasonal Promotion',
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
                })
              }
            >
              <Plus size={14} />
              <span>Add Promotional Offer</span>
            </button>
          </div>
          <div className="ad-toolbar ad-toolbar--compact">
            <input
              type="search"
              className="ad-input"
              style={{ flex: '1 1 240px' }}
              placeholder="Search coupon code or offer title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Title</th>
                  <th>Discount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOffers.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No promotional offers match your search.
                    </td>
                  </tr>
                ) : (
                  filteredOffers.map((o) => (
                    <tr
                      key={o.id}
                      className="ad-row-clickable"
                      onClick={(e) => {
                        if (e.target.closest('button, a')) return;
                        setInspectOffer(o);
                      }}
                    >
                      <td><strong>{o.code}</strong></td>
                      <td>{o.title}</td>
                      <td>
                        {o.discountType === 'percentage'
                          ? `${o.discountValue}%`
                          : formatINR(o.discountValue)}
                      </td>
                      <td><AdminStatusBadge status={o.status} /></td>
                      <td>
                        <div className="ad-actions-cell">
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--ghost"
                            onClick={() => setInspectOffer(o)}
                            title="Inspect Offer"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--danger"
                            onClick={() => onDeleteOffer?.(o.id)}
                          >
                            <Trash2 size={13} />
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
      )}

      {tab === 'sections' && (
        <section className="ad-panel ad-panel--compact">
          <div className="ad-panel__head">
            <h2>Storefront Sections Visibility</h2>
          </div>
          <form onSubmit={handleSaveContent} className="ad-form-grid">
            {[
              { key: 'bookCorner', label: 'Show 3D Book Corner Shelf Section' },
              { key: 'categories', label: 'Show Browse Categories Section' },
              { key: 'newArrivals', label: 'Show New Arrivals Grid Section' },
              { key: 'features', label: 'Show Why BookNova Editorial Section' },
            ].map((sec) => (
              <label key={sec.key} className="ad-switch-row">
                <span>{sec.label}</span>
                <input
                  type="checkbox"
                  checked={contentForm.visibleSections?.[sec.key] !== false}
                  onChange={(e) =>
                    setContentForm((p) => ({
                      ...p,
                      visibleSections: {
                        ...(p.visibleSections || {}),
                        [sec.key]: e.target.checked,
                      },
                    }))
                  }
                />
              </label>
            ))}
            <div className="ad-field ad-field--full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="ad-btn ad-btn--primary">
                Save Homepage Sections
              </button>
            </div>
          </form>
        </section>
      )}

      <AdminModal
        open={Boolean(liveCurationBook)}
        title={liveCurationBook?.bookName}
        subtitle={liveCurationBook ? `${liveCurationBook.vendorName} · Storefront Placement` : ''}
        onClose={() => setCurationBookId(null)}
        maxWidth={500}
      >
        {liveCurationBook && (
          <div className="ad-activity-list">
            {[
              { key: 'featured', label: 'Featured Hero' },
              { key: 'trending', label: 'Trending Books' },
              { key: 'isNew', label: 'New Arrivals' },
              { key: 'bestseller', label: 'Bestsellers' },
            ].map((item) => (
              <div key={item.key} className="ad-switch-row">
                <span>{item.label}</span>
                <button
                  type="button"
                  className={`ad-btn ad-btn--sm ${liveCurationBook[item.key] ? 'ad-btn--primary' : 'ad-btn--ghost'}`}
                  onClick={() => onToggleBookFlag?.(liveCurationBook.id, item.key)}
                >
                  {liveCurationBook[item.key] ? 'Enabled' : 'Off'}
                </button>
              </div>
            ))}
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(inspectOffer)}
        title={inspectOffer ? `${inspectOffer.code} · ${inspectOffer.title}` : ''}
        subtitle={inspectOffer ? inspectOffer.offerKind : ''}
        onClose={() => setInspectOffer(null)}
        maxWidth={480}
        footer={
          inspectOffer && (
            <>
              <button
                type="button"
                className="ad-btn ad-btn--danger"
                onClick={() => {
                  onDeleteOffer?.(inspectOffer.id);
                  setInspectOffer(null);
                }}
              >
                <Trash2 size={14} />
                <span>Delete Offer</span>
              </button>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setInspectOffer(null)}>
                Close
              </button>
            </>
          )
        }
      >
        {inspectOffer && (
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div><span>Coupon Code</span><strong>{inspectOffer.code}</strong></div>
            <div>
              <span>Discount</span>
              <strong>
                {inspectOffer.discountType === 'percentage'
                  ? `${inspectOffer.discountValue}%`
                  : formatINR(inspectOffer.discountValue)}
              </strong>
            </div>
            <div><span>Scope</span><strong>{inspectOffer.scope}</strong></div>
            <div><span>Status</span><AdminStatusBadge status={inspectOffer.status} /></div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(offerModal)}
        title="Add Storefront Promotional Offer"
        onClose={() => setOfferModal(null)}
        maxWidth={480}
        footer={
          <>
            <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setOfferModal(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="ad-btn ad-btn--primary"
              onClick={() => {
                if (!offerModal.code.trim()) return;
                onSaveOffer?.({ ...offerModal, code: offerModal.code.trim().toUpperCase() });
                setOfferModal(null);
              }}
            >
              Save Offer
            </button>
          </>
        }
      >
        {offerModal && (
          <div className="ad-form-grid">
            <div className="ad-field">
              <label>Offer Title</label>
              <input
                value={offerModal.title}
                onChange={(e) => setOfferModal((p) => ({ ...p, title: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Coupon Code</label>
              <input
                value={offerModal.code}
                onChange={(e) => setOfferModal((p) => ({ ...p, code: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Discount Value</label>
              <input
                type="number"
                value={offerModal.discountValue}
                onChange={(e) =>
                  setOfferModal((p) => ({ ...p, discountValue: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Type</label>
              <select
                value={offerModal.discountType}
                onChange={(e) =>
                  setOfferModal((p) => ({ ...p, discountType: e.target.value }))
                }
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </select>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}

/* ============================================================================
   REVIEWS & COMPLAINTS (Reviews + Customer Complaints + Vendor Complaints)
   ============================================================================ */
export function SuperAdminReviewsComplaintsSection({
  reviews = [],
  complaints = [],
  onToggleReview,
  onUpdateComplaint,
}) {
  const [tab, setTab] = useState('reviews'); // 'reviews' | 'customer_complaints' | 'vendor_complaints'
  const [search, setSearch] = useState('');
  const [activeReviewId, setActiveReviewId] = useState(null);
  const [activeComplaint, setActiveComplaint] = useState(null);
  const [noteText, setNoteText] = useState('');

  const q = search.trim().toLowerCase();
  const filteredReviews = reviews.filter((rev) => {
    if (!q) return true;
    return (
      rev.bookName.toLowerCase().includes(q) ||
      rev.customerName.toLowerCase().includes(q) ||
      rev.vendorName.toLowerCase().includes(q)
    );
  });

  const visibleComplaints = complaints
    .filter((c) =>
      tab === 'customer_complaints'
        ? c.sourceType === 'Customer Complaint'
        : c.sourceType === 'Vendor Complaint'
    )
    .filter((cmp) => {
      if (!q) return true;
      return (
        cmp.id.toLowerCase().includes(q) ||
        cmp.subject.toLowerCase().includes(q) ||
        cmp.raisedBy.toLowerCase().includes(q)
      );
    });

  const liveReview = activeReviewId
    ? reviews.find((r) => r.id === activeReviewId) || null
    : null;

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>
            {tab === 'reviews'
              ? 'Reviews & Ratings'
              : tab === 'customer_complaints'
              ? 'Customer Complaints'
              : 'Vendor Complaints'}
          </h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder={
              tab === 'reviews'
                ? 'Search book title, customer, or vendor...'
                : 'Search complaint ID, subject, or reporter...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AdminSelectMenu
            label="Filter feedback category"
            icon={MessageSquareWarning}
            defaultVal="reviews"
            value={tab}
            options={[
              { value: 'reviews', label: `Reviews & Ratings (${reviews.length})` },
              {
                value: 'customer_complaints',
                label: `Customer Complaints (${complaints.filter((c) => c.sourceType === 'Customer Complaint').length})`,
              },
              {
                value: 'vendor_complaints',
                label: `Vendor Complaints (${complaints.filter((c) => c.sourceType === 'Vendor Complaint').length})`,
              },
            ]}
            onChange={(val) => {
              setTab(val);
              setSearch('');
            }}
          />
        </div>

        {tab === 'reviews' ? (
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Vendor</th>
                  <th>Customer</th>
                  <th>Rating</th>
                  <th>Review Comment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReviews.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No matching reviews found.
                    </td>
                  </tr>
                ) : (
                  filteredReviews.map((rev) => (
                    <tr
                      key={rev.id}
                      className="ad-row-clickable"
                      onClick={(e) => {
                        if (e.target.closest('button, a')) return;
                        setActiveReviewId(rev.id);
                      }}
                    >
                      <td><strong>{rev.bookName}</strong></td>
                      <td>{rev.vendorName}</td>
                      <td>{rev.customerName}</td>
                      <td>
                        <span style={{ display: 'inline-flex', gap: 2, color: '#c5a267' }}>
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star key={i} size={13} fill={i <= rev.rating ? 'currentColor' : 'none'} />
                          ))}
                        </span>
                      </td>
                      <td style={{ maxWidth: 280 }}>{rev.comment}</td>
                      <td><AdminStatusBadge status={rev.status} /></td>
                      <td>
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => onToggleReview?.(rev.id)}
                        >
                          {rev.status === 'Hidden' ? <RotateCcw size={13} /> : <EyeOff size={13} />}
                          <span>{rev.status === 'Hidden' ? 'Restore' : 'Hide'}</span>
                        </button>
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
                  <th>Complaint ID</th>
                  <th>Subject</th>
                  <th>Raised By / Against</th>
                  <th>Order Ref</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleComplaints.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No matching complaints found.
                    </td>
                  </tr>
                ) : (
                  visibleComplaints.map((cmp) => (
                    <tr
                      key={cmp.id}
                      className="ad-row-clickable"
                      onClick={(e) => {
                        if (e.target.closest('button, a')) return;
                        setActiveComplaint(cmp);
                        setNoteText(cmp.resolutionNote || '');
                      }}
                    >
                      <td><strong>{cmp.id}</strong></td>
                      <td><strong>{cmp.subject}</strong></td>
                      <td>
                        <div>{cmp.raisedBy}</div>
                        <small style={{ color: 'var(--ad-text-muted)' }}>Against {cmp.against}</small>
                      </td>
                      <td>{cmp.orderRef}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{cmp.date}</td>
                      <td>
                        <AdminStatusBadge
                          status={cmp.status === 'Resolved' ? 'Completed' : 'Pending'}
                          label={cmp.status}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--pista"
                          onClick={() => {
                            setActiveComplaint(cmp);
                            setNoteText(cmp.resolutionNote || '');
                          }}
                        >
                          <Eye size={13} />
                          <span>Resolve</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminModal
        open={Boolean(liveReview)}
        title={liveReview?.bookName}
        subtitle={liveReview ? `Reviewed by ${liveReview.customerName} · ${liveReview.vendorName}` : ''}
        onClose={() => setActiveReviewId(null)}
        maxWidth={500}
        footer={
          liveReview && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setActiveReviewId(null)}>
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => onToggleReview?.(liveReview.id)}
              >
                {liveReview.status === 'Hidden' ? <RotateCcw size={14} /> : <EyeOff size={14} />}
                <span>{liveReview.status === 'Hidden' ? 'Restore Review' : 'Hide Review'}</span>
              </button>
            </>
          )
        }
      >
        {liveReview && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '0.75rem' }}>
              <span style={{ display: 'inline-flex', gap: 2, color: '#c5a267' }}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} size={14} fill={i <= liveReview.rating ? 'currentColor' : 'none'} />
                ))}
              </span>
              <AdminStatusBadge status={liveReview.status} />
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.55, color: 'var(--ad-text-secondary)' }}>
              “{liveReview.comment}”
            </p>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(activeComplaint)}
        title={activeComplaint ? `${activeComplaint.id} · ${activeComplaint.subject}` : ''}
        subtitle={
          activeComplaint
            ? `Raised by ${activeComplaint.raisedBy} · Order ${activeComplaint.orderRef}`
            : ''
        }
        onClose={() => setActiveComplaint(null)}
        maxWidth={540}
        footer={
          activeComplaint && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setActiveComplaint(null)}>
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => {
                  onUpdateComplaint?.(activeComplaint.id, 'Resolved', noteText);
                  setActiveComplaint(null);
                }}
              >
                <Check size={14} />
                <span>Mark Resolved</span>
              </button>
            </>
          )
        }
      >
        {activeComplaint && (
          <div>
            <div className="ad-detail-kv">
              <div><span>Against</span><strong>{activeComplaint.against}</strong></div>
              <div><span>Date</span><strong>{activeComplaint.date}</strong></div>
              <div>
                <span>Status</span>
                <AdminStatusBadge
                  status={activeComplaint.status === 'Resolved' ? 'Completed' : 'Pending'}
                  label={activeComplaint.status}
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span>Complaint Message</span>
                <strong>{activeComplaint.message}</strong>
              </div>
            </div>
            <div className="ad-field">
              <label>Resolution Note</label>
              <textarea
                rows={2}
                placeholder="Add resolution notes..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
