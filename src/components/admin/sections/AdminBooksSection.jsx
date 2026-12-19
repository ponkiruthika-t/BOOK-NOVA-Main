import React, { useMemo, useState } from 'react';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Check,
  X,
  FolderKanban,
  IndianRupee,
  History,
  Tag,
  Store,
  Boxes,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminConfirmDialog,
  AdminPagination,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

function getStockLabel(qty) {
  if (Number(qty) <= 0) return 'Out of Stock';
  if (Number(qty) <= 12) return 'Low Stock';
  return 'In Stock';
}

export function AdminBooksSection({
  books = [],
  categories = [],
  vendors = [],
  priceHistory = [],
  onSaveBook,
  onDeleteBook,
  onToggleListingStatus,
  onToggleBookFlag,
  onUpdateBookPrice,
  onDecidePriceRequest,
  onSaveCategories,
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'price-history'
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [viewBook, setViewBook] = useState(null);
  const [inspectPriceEntry, setInspectPriceEntry] = useState(null);
  const [editBook, setEditBook] = useState(null);
  const [priceTarget, setPriceTarget] = useState(null);
  const [priceForm, setPriceForm] = useState({
    originalPrice: 0,
    sellingPrice: 0,
    discountPrice: '',
    removeDiscount: false,
    reason: '',
  });
  const [priceErr, setPriceErr] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [formErr, setFormErr] = useState('');

  const pendingPriceCount = priceHistory.filter(
    (h) => h.status === 'Pending Approval'
  ).length;

  const openPriceModal = (book) => {
    setPriceErr('');
    setPriceTarget(book);
    setPriceForm({
      originalPrice: Number(book.originalPrice || book.sellingPrice || 499),
      sellingPrice: Number(book.sellingPrice || 499),
      discountPrice:
        book.discountPrice && Number(book.discountPrice) < Number(book.sellingPrice)
          ? String(book.discountPrice)
          : '',
      removeDiscount: false,
      reason: '',
    });
  };

  const applyQuickDiscountPct = (pct) => {
    setPriceForm((p) => {
      const mrp = Math.max(Number(p.originalPrice || p.sellingPrice || 499), Number(p.sellingPrice || 499));
      const discounted = Math.max(1, Math.round(mrp * (1 - pct / 100)));
      return {
        ...p,
        originalPrice: mrp,
        sellingPrice: discounted,
        discountPrice: '',
        removeDiscount: false,
        reason: p.reason || `Applied ${pct}% discount via Super Admin`,
      };
    });
  };

  const handleSavePriceSubmit = (e) => {
    e.preventDefault();
    const sell = Number(priceForm.sellingPrice);
    const orig = Number(priceForm.originalPrice);
    const disc = priceForm.discountPrice !== '' ? Number(priceForm.discountPrice) : null;
    if (!sell || sell <= 0) {
      setPriceErr('Selling price must be greater than ₹0.');
      return;
    }
    if (!priceForm.removeDiscount && orig > 0 && orig < sell) {
      setPriceErr('Original price (MRP) cannot be lower than selling price.');
      return;
    }
    if (disc !== null && (disc <= 0 || disc >= sell)) {
      setPriceErr('Optional discount offer price must be less than selling price.');
      return;
    }
    onUpdateBookPrice?.(priceTarget.id, {
      originalPrice: orig || sell,
      sellingPrice: sell,
      discountPrice: disc,
      removeDiscount: priceForm.removeDiscount,
      reason: priceForm.reason,
    });
    setPriceTarget(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (categoryFilter !== 'All' && b.category !== categoryFilter) return false;
      if (vendorFilter !== 'All' && b.vendorName !== vendorFilter) return false;
      const stLabel = getStockLabel(b.availableQuantity);
      if (stockFilter !== 'All' && stLabel !== stockFilter) return false;
      if (!q) return true;
      return (
        b.bookName.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.vendorName.toLowerCase().includes(q)
      );
    });
  }, [books, search, categoryFilter, vendorFilter, stockFilter]);

  const filteredPriceHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return priceHistory;
    return priceHistory.filter(
      (h) =>
        h.bookTitle.toLowerCase().includes(q) ||
        h.vendorName.toLowerCase().includes(q) ||
        String(h.reason || '').toLowerCase().includes(q)
    );
  }, [priceHistory, search]);

  const pageSize = 7;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pagedPriceHistory = filteredPriceHistory.slice((page - 1) * pageSize, page * pageSize);

  const liveViewBook = viewBook ? books.find((b) => b.id === viewBook.id) || viewBook : null;

  const openAddBook = () => {
    setFormErr('');
    setEditBook({
      isNew: true,
      id: `book-${Date.now()}`,
      bookName: '',
      author: '',
      isbn: '978-81-94820-99-0',
      publisher: 'BookNova Heritage Editions',
      edition: 'First Hardcover',
      category: categories[0]?.name || 'Literary Fiction',
      vendorName: vendors[0]?.storeName || 'Leaf & Spine Press',
      sellingPrice: 499,
      availableQuantity: 25,
      listingStatus: 'approved',
      coverImage: books[0]?.coverImage || '',
      description: '',
    });
  };

  const handleSaveBookSubmit = (e) => {
    e.preventDefault();
    if (!editBook.bookName.trim() || !editBook.author.trim() || !editBook.isbn.trim()) {
      setFormErr('Book Name, Author, and ISBN are required.');
      return;
    }
    if (Number(editBook.sellingPrice) <= 0) {
      setFormErr('Selling price must be greater than ₹0.');
      return;
    }
    onSaveBook?.(editBook);
    setEditBook(null);
  };

  const handleAddCategory = (e) => {
    e.preventDefault();
    const cleaned = newCatName.trim();
    if (!cleaned) return;
    if (categories.some((c) => c.name.toLowerCase() === cleaned.toLowerCase())) {
      onShowToast?.('Category already exists.');
      return;
    }
    const next = [
      ...categories,
      {
        id: `cat-${Date.now()}`,
        name: cleaned,
        slug: cleaned.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        active: true,
        taxRate: 0,
      },
    ];
    onSaveCategories?.(next);
    setNewCatName('');
    onShowToast?.(`Category "${cleaned}" added.`);
  };

  return (
    <div>
      {activeTab === 'catalog' ? (
        <section className="ad-panel ad-panel--compact">
          <div className="ad-panel__head">
            <h2>Book &amp; Catalog Management</h2>
            <div className="ad-actions-cell">
              <button
                type="button"
                className="ad-btn ad-btn--pista ad-btn--sm"
                onClick={() => setCatModalOpen(true)}
                title="Manage Categories"
              >
                <FolderKanban size={13} />
                <span>Manage Categories ({categories.length})</span>
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary ad-btn--sm"
                onClick={openAddBook}
              >
                <Plus size={14} />
                <span>Add Book Listing</span>
              </button>
            </div>
          </div>

          <div className="ad-toolbar ad-toolbar--compact">
            <input
              type="search"
              className="ad-input"
              style={{ flex: '1 1 220px' }}
              placeholder="Search book title, author, ISBN, or vendor..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

            <AdminSelectMenu
              label="Switch catalog view"
              icon={History}
              defaultVal="catalog"
              value={activeTab}
              options={[
                { value: 'catalog', label: `Catalog Books (${books.length})` },
                {
                  value: 'price-history',
                  label: `Price History (${pendingPriceCount || priceHistory.length})`,
                },
              ]}
              onChange={(val) => {
                setActiveTab(val);
                setPage(1);
              }}
            />

            <AdminSelectMenu
              label="Filter by category"
              icon={Tag}
              defaultVal="All"
              value={categoryFilter}
              options={[
                { value: 'All', label: 'All Categories' },
                ...categories.map((c) => ({ value: c.name, label: c.name })),
              ]}
              onChange={(val) => {
                setCategoryFilter(val);
                setPage(1);
              }}
            />

            <AdminSelectMenu
              label="Filter by vendor"
              icon={Store}
              defaultVal="All"
              value={vendorFilter}
              options={[
                { value: 'All', label: 'All Vendors' },
                ...Array.from(new Set(books.map((b) => b.vendorName))).map((v) => ({
                  value: v,
                  label: v,
                })),
              ]}
              onChange={(val) => {
                setVendorFilter(val);
                setPage(1);
              }}
            />

            <AdminSelectMenu
              label="Filter by stock level"
              icon={Boxes}
              defaultVal="All"
              value={stockFilter}
              options={[
                { value: 'All', label: 'All Stock Levels' },
                { value: 'In Stock', label: 'In Stock' },
                { value: 'Low Stock', label: 'Low Stock' },
                { value: 'Out of Stock', label: 'Out of Stock' },
              ]}
              onChange={(val) => {
                setStockFilter(val);
                setPage(1);
              }}
            />
          </div>

          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Author</th>
                  <th>ISBN</th>
                  <th>Publisher &amp; Edition</th>
                  <th>Category</th>
                  <th>Vendor</th>
                  <th>Pricing &amp; Discount</th>
                  <th>Qty / Stock</th>
                  <th>Store Curation &amp; Active</th>
                  <th>Listing Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.length === 0 ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No books match your search filters.
                    </td>
                  </tr>
                ) : (
                  paged.map((b) => {
                    const stockStatus = getStockLabel(b.availableQuantity);
                    const eff = Number(
                      b.discountPrice && Number(b.discountPrice) < Number(b.sellingPrice)
                        ? b.discountPrice
                        : b.sellingPrice
                    );
                    const orig = Number(b.originalPrice || eff);
                    const pct = orig > eff ? Math.round(((orig - eff) / orig) * 100) : 0;
                    return (
                      <tr
                        key={b.id}
                        className="ad-row-clickable"
                        onClick={(e) => {
                          if (e.target.closest('button, a')) return;
                          setViewBook(b);
                        }}
                      >
                        <td>
                          <div className="ad-book-cell ad-book-cell--compact">
                            <img
                              src={b.coverImage}
                              alt={b.bookName}
                              className="ad-book-thumb"
                            />
                            <strong>{b.bookName}</strong>
                          </div>
                        </td>
                        <td>{b.author}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{b.isbn}</td>
                        <td>
                          <div>{b.publisher || 'BookNova Heritage Press'}</div>
                          <small style={{ color: 'var(--ad-text-muted)' }}>
                            {b.edition || 'First Hardcover'}
                          </small>
                        </td>
                        <td>{b.category}</td>
                        <td>{b.vendorName}</td>
                        <td>
                          <div style={{ minWidth: 135 }}>
                            <strong>{formatINR(eff)}</strong>{' '}
                            {orig > eff && (
                              <>
                                <del style={{ fontSize: '0.73rem', color: 'var(--ad-text-muted)' }}>
                                  {formatINR(orig)}
                                </del>{' '}
                                <span className="ad-badge ad-badge--gold">{pct}% OFF</span>
                              </>
                            )}
                            {b.priceManagedBy && (
                              <div style={{ fontSize: '0.68rem', color: 'var(--ad-success)', marginTop: 2 }}>
                                {b.priceManagedBy}
                              </div>
                            )}
                            {b.pendingVendorPrice && (
                              <div style={{ fontSize: '0.69rem', color: 'var(--ad-warning)', marginTop: 2 }}>
                                Pending Req: {formatINR(b.pendingVendorPrice.sellingPrice)}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ marginBottom: 4 }}>
                            <strong>{b.availableQuantity} units</strong>
                          </div>
                          <AdminStatusBadge status={stockStatus} />
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 210 }}>
                            <button
                              type="button"
                              className={`ad-btn ad-btn--sm ${
                                b.isActiveOnStore !== false ? 'ad-btn--primary' : 'ad-btn--danger'
                              }`}
                              onClick={() => onToggleBookFlag?.(b.id, 'isActiveOnStore')}
                            >
                              {b.isActiveOnStore !== false ? 'Active' : 'Inactive'}
                            </button>
                            <button
                              type="button"
                              className={`ad-btn ad-btn--sm ${b.featured ? 'ad-btn--pista' : 'ad-btn--ghost'}`}
                              onClick={() => onToggleBookFlag?.(b.id, 'featured')}
                            >
                              Featured
                            </button>
                            <button
                              type="button"
                              className={`ad-btn ad-btn--sm ${b.trending ? 'ad-btn--pista' : 'ad-btn--ghost'}`}
                              onClick={() => onToggleBookFlag?.(b.id, 'trending')}
                            >
                              Trending
                            </button>
                            <button
                              type="button"
                              className={`ad-btn ad-btn--sm ${b.bestseller ? 'ad-btn--pista' : 'ad-btn--ghost'}`}
                              onClick={() => onToggleBookFlag?.(b.id, 'bestseller')}
                            >
                              Bestseller
                            </button>
                          </div>
                        </td>
                        <td><AdminStatusBadge status={b.listingStatus} /></td>
                        <td>
                          <div className="ad-actions-cell">
                            <button
                              type="button"
                              className="ad-btn ad-btn--sm ad-btn--primary"
                              onClick={() => openPriceModal(b)}
                              title="Edit Book Selling Price & Discounts"
                            >
                              <IndianRupee size={13} />
                              <span>Edit Price</span>
                            </button>
                            <button
                              type="button"
                              className="ad-btn ad-btn--sm ad-btn--ghost"
                              onClick={() => setViewBook(b)}
                              title="View Book Details"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              className="ad-btn ad-btn--sm ad-btn--pista"
                              onClick={() => {
                                setFormErr('');
                                setEditBook({ ...b, isNew: false });
                              }}
                              title="Edit Book Details"
                            >
                              <Pencil size={13} />
                            </button>
                            {b.listingStatus !== 'approved' && (
                              <button
                                type="button"
                                className="ad-btn ad-btn--sm ad-btn--primary"
                                onClick={() => onToggleListingStatus?.(b.id, 'approved')}
                                title="Approve Listing"
                              >
                                <Check size={13} />
                              </button>
                            )}
                            {b.listingStatus !== 'rejected' && (
                              <button
                                type="button"
                                className="ad-btn ad-btn--sm ad-btn--ghost"
                                onClick={() => onToggleListingStatus?.(b.id, 'rejected')}
                                title="Reject Listing"
                              >
                                <X size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="ad-btn ad-btn--sm ad-btn--danger"
                              onClick={() => setDeleteTarget(b)}
                              title="Remove Listing"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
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
      ) : (
        <section className="ad-panel ad-panel--compact">
          <div className="ad-panel__head">
            <div>
              <h2>Book Price Change History &amp; Vendor Price Requests</h2>
            </div>
          </div>

          <div className="ad-toolbar ad-toolbar--compact">
            <input
              type="search"
              className="ad-input"
              style={{ flex: '1 1 220px' }}
              placeholder="Search book title, vendor, or audit note..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

            <AdminSelectMenu
              label="Switch catalog view"
              icon={History}
              defaultVal="catalog"
              value={activeTab}
              options={[
                { value: 'catalog', label: `Catalog Books (${books.length})` },
                {
                  value: 'price-history',
                  label: `Price History (${pendingPriceCount || priceHistory.length})`,
                },
              ]}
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
                  <th>Book Title</th>
                  <th>Vendor</th>
                  <th>Changed By</th>
                  <th>Previous Price</th>
                  <th>Updated Price</th>
                  <th>Reason / Note</th>
                  <th>Date &amp; Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedPriceHistory.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No price revisions match your search.
                    </td>
                  </tr>
                ) : (
                  pagedPriceHistory.map((h) => (
                    <tr
                      key={h.id}
                      className="ad-row-clickable"
                      onClick={(e) => {
                        if (e.target.closest('button, a')) return;
                        setInspectPriceEntry(h);
                      }}
                    >
                      <td><strong>{h.bookTitle}</strong></td>
                      <td>{h.vendorName}</td>
                      <td>
                        <strong>{h.changedByRole}</strong>
                        <div style={{ fontSize: '0.71rem', color: 'var(--ad-text-muted)' }}>
                          {h.changedByName}
                        </div>
                      </td>
                      <td>
                        <div>Sell: {formatINR(h.previousSellingPrice)}</div>
                        <small style={{ color: 'var(--ad-text-muted)' }}>
                          MRP: {formatINR(h.previousOriginalPrice)}
                          {h.previousDiscountPrice ? ` · Disc: ${formatINR(h.previousDiscountPrice)}` : ''}
                        </small>
                      </td>
                      <td>
                        <strong style={{ color: 'var(--ad-success)' }}>
                          Sell: {formatINR(h.newSellingPrice)}
                        </strong>
                        <div style={{ fontSize: '0.71rem', color: 'var(--ad-text-muted)' }}>
                          MRP: {formatINR(h.newOriginalPrice)}
                          {h.newDiscountPrice ? ` · Disc: ${formatINR(h.newDiscountPrice)}` : ''}
                        </div>
                      </td>
                      <td style={{ maxWidth: 210, fontSize: '0.77rem' }}>{h.reason}</td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>{h.timestamp}</td>
                      <td>
                        <AdminStatusBadge
                          status={
                            h.status === 'Applied Live' || h.status === 'Approved & Applied'
                              ? 'active'
                              : h.status === 'Pending Approval'
                              ? 'pending'
                              : 'rejected'
                          }
                          label={h.status}
                        />
                      </td>
                      <td>
                        <div className="ad-actions-cell">
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--ghost"
                            onClick={() => setInspectPriceEntry(h)}
                            title="Inspect Revision"
                          >
                            <Eye size={13} />
                          </button>
                          {h.status === 'Pending Approval' && (
                            <>
                              <button
                                type="button"
                                className="ad-btn ad-btn--sm ad-btn--primary"
                                onClick={() => onDecidePriceRequest?.(h.id, true)}
                              >
                                <Check size={13} />
                                <span>Approve Live</span>
                              </button>
                              <button
                                type="button"
                                className="ad-btn ad-btn--sm ad-btn--danger"
                                onClick={() => onDecidePriceRequest?.(h.id, false)}
                              >
                                <X size={13} />
                              </button>
                            </>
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
            totalItems={filteredPriceHistory.length}
            onPageChange={setPage}
          />
        </section>
      )}

      {/* Price History Entry Modal */}
      <AdminModal
        open={Boolean(inspectPriceEntry)}
        title={inspectPriceEntry ? `Price Revision · ${inspectPriceEntry.bookTitle}` : ''}
        subtitle={
          inspectPriceEntry
            ? `${inspectPriceEntry.vendorName} · ${inspectPriceEntry.timestamp}`
            : ''
        }
        onClose={() => setInspectPriceEntry(null)}
        maxWidth={540}
        footer={
          inspectPriceEntry && (
            <>
              <button
                type="button"
                className="ad-btn ad-btn--ghost"
                onClick={() => setInspectPriceEntry(null)}
              >
                Close
              </button>
              {inspectPriceEntry.status === 'Pending Approval' && (
                <>
                  <button
                    type="button"
                    className="ad-btn ad-btn--danger"
                    onClick={() => {
                      onDecidePriceRequest?.(inspectPriceEntry.id, false);
                      setInspectPriceEntry(null);
                    }}
                  >
                    <X size={14} />
                    <span>Reject Request</span>
                  </button>
                  <button
                    type="button"
                    className="ad-btn ad-btn--primary"
                    onClick={() => {
                      onDecidePriceRequest?.(inspectPriceEntry.id, true);
                      setInspectPriceEntry(null);
                    }}
                  >
                    <Check size={14} />
                    <span>Approve Live</span>
                  </button>
                </>
              )}
            </>
          )
        }
      >
        {inspectPriceEntry && (
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div>
              <span>Changed By</span>
              <strong>{inspectPriceEntry.changedByRole} · {inspectPriceEntry.changedByName}</strong>
            </div>
            <div>
              <span>Status</span>
              <AdminStatusBadge
                status={
                  inspectPriceEntry.status === 'Applied Live' ||
                  inspectPriceEntry.status === 'Approved & Applied'
                    ? 'active'
                    : inspectPriceEntry.status === 'Pending Approval'
                    ? 'pending'
                    : 'rejected'
                }
                label={inspectPriceEntry.status}
              />
            </div>
            <div>
              <span>Previous Price</span>
              <strong>
                Sell: {formatINR(inspectPriceEntry.previousSellingPrice)} (MRP {formatINR(inspectPriceEntry.previousOriginalPrice)})
              </strong>
            </div>
            <div>
              <span>Updated Price</span>
              <strong style={{ color: 'var(--ad-success)' }}>
                Sell: {formatINR(inspectPriceEntry.newSellingPrice)} (MRP {formatINR(inspectPriceEntry.newOriginalPrice)})
              </strong>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <span>Reason / Audit Note</span>
              <strong>{inspectPriceEntry.reason || '—'}</strong>
            </div>
          </div>
        )}
      </AdminModal>

      {/* View Book Details & Governance Modal */}
      <AdminModal
        open={Boolean(liveViewBook)}
        title={liveViewBook?.bookName}
        subtitle={liveViewBook ? `By ${liveViewBook.author} · ${liveViewBook.vendorName}` : ''}
        onClose={() => setViewBook(null)}
        maxWidth={700}
        footer={
          liveViewBook && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div className="ad-actions-cell">
                <button
                  type="button"
                  className="ad-btn ad-btn--primary ad-btn--sm"
                  onClick={() => {
                    const target = liveViewBook;
                    setViewBook(null);
                    openPriceModal(target);
                  }}
                >
                  <IndianRupee size={13} />
                  <span>Edit Price</span>
                </button>
                <button
                  type="button"
                  className="ad-btn ad-btn--pista ad-btn--sm"
                  onClick={() => {
                    const target = { ...liveViewBook, isNew: false };
                    setViewBook(null);
                    setFormErr('');
                    setEditBook(target);
                  }}
                >
                  <Pencil size={13} />
                  <span>Edit Details</span>
                </button>
                {liveViewBook.listingStatus !== 'approved' && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--primary ad-btn--sm"
                    onClick={() => onToggleListingStatus?.(liveViewBook.id, 'approved')}
                  >
                    <Check size={13} />
                    <span>Approve</span>
                  </button>
                )}
                {liveViewBook.listingStatus !== 'rejected' && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--ghost ad-btn--sm"
                    onClick={() => onToggleListingStatus?.(liveViewBook.id, 'rejected')}
                  >
                    <X size={13} />
                    <span>Reject</span>
                  </button>
                )}
                <button
                  type="button"
                  className="ad-btn ad-btn--danger ad-btn--sm"
                  onClick={() => {
                    const target = liveViewBook;
                    setViewBook(null);
                    setDeleteTarget(target);
                  }}
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>
              <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => setViewBook(null)}>
                Close
              </button>
            </div>
          )
        }
      >
        {liveViewBook && (
          <div>
            <div className="ad-book-overview-row">
              <img
                src={liveViewBook.coverImage}
                alt={liveViewBook.bookName}
                style={{ width: 92, height: 132, objectFit: 'cover', borderRadius: 6 }}
              />
              <div className="ad-detail-kv" style={{ flex: 1, marginBottom: 0 }}>
                <div><span>ISBN-13</span><strong>{liveViewBook.isbn}</strong></div>
                <div><span>Publisher &amp; Edition</span><strong>{liveViewBook.publisher} · {liveViewBook.edition}</strong></div>
                <div><span>Category</span><strong>{liveViewBook.category}</strong></div>
                <div><span>Price</span><strong>{formatINR(liveViewBook.sellingPrice)}</strong></div>
                <div>
                  <span>Stock</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong>{liveViewBook.availableQuantity} copies</strong>
                    <AdminStatusBadge status={getStockLabel(liveViewBook.availableQuantity)} />
                  </div>
                </div>
                <div><span>Listing Status</span><AdminStatusBadge status={liveViewBook.listingStatus} /></div>
              </div>
            </div>

            <div className="ad-toolbar" style={{ marginBottom: '0.8rem' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>Curation &amp; Storefront:</span>
              <button
                type="button"
                className={`ad-btn ad-btn--sm ${liveViewBook.isActiveOnStore !== false ? 'ad-btn--primary' : 'ad-btn--ghost'}`}
                onClick={() => onToggleBookFlag?.(liveViewBook.id, 'isActiveOnStore')}
              >
                <BookOpen size={12} />
                <span>{liveViewBook.isActiveOnStore !== false ? 'Storefront Live' : 'Storefront Paused'}</span>
              </button>
              <button
                type="button"
                className={`ad-btn ad-btn--sm ${liveViewBook.featured ? 'ad-btn--pista' : 'ad-btn--ghost'}`}
                onClick={() => onToggleBookFlag?.(liveViewBook.id, 'featured')}
              >
                Featured
              </button>
              <button
                type="button"
                className={`ad-btn ad-btn--sm ${liveViewBook.trending ? 'ad-btn--pista' : 'ad-btn--ghost'}`}
                onClick={() => onToggleBookFlag?.(liveViewBook.id, 'trending')}
              >
                Trending
              </button>
              <button
                type="button"
                className={`ad-btn ad-btn--sm ${liveViewBook.bestseller ? 'ad-btn--pista' : 'ad-btn--ghost'}`}
                onClick={() => onToggleBookFlag?.(liveViewBook.id, 'bestseller')}
              >
                Bestseller
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ad-text-secondary)' }}>
              {liveViewBook.description || 'Editorial hardcover edition inspected by BookNova curatorial desk.'}
            </p>
          </div>
        )}
      </AdminModal>

      {/* Add / Edit Book Modal */}
      <AdminModal
        open={Boolean(editBook)}
        title={editBook?.isNew ? 'Add New Catalog Book' : 'Edit Book Listing'}
        onClose={() => setEditBook(null)}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setEditBook(null)}
            >
              Cancel
            </button>
            <button type="submit" form="ad-book-form" className="ad-btn ad-btn--primary">
              Save Book Listing
            </button>
          </>
        }
      >
        {editBook && (
          <form id="ad-book-form" className="ad-form-grid" onSubmit={handleSaveBookSubmit}>
            {formErr && (
              <div className="ad-field ad-field--full" style={{ color: 'var(--ad-danger)', fontSize: '0.8rem' }}>
                {formErr}
              </div>
            )}
            <div className="ad-field">
              <label>Book Name *</label>
              <input
                value={editBook.bookName}
                onChange={(e) => setEditBook((p) => ({ ...p, bookName: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Author *</label>
              <input
                value={editBook.author}
                onChange={(e) => setEditBook((p) => ({ ...p, author: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>ISBN *</label>
              <input
                value={editBook.isbn}
                onChange={(e) => setEditBook((p) => ({ ...p, isbn: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Publisher</label>
              <input
                value={editBook.publisher}
                onChange={(e) => setEditBook((p) => ({ ...p, publisher: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Edition</label>
              <input
                value={editBook.edition}
                onChange={(e) => setEditBook((p) => ({ ...p, edition: e.target.value }))}
              />
            </div>
            <div className="ad-field">
              <label>Category</label>
              <select
                value={editBook.category}
                onChange={(e) => setEditBook((p) => ({ ...p, category: e.target.value }))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="ad-field">
              <label>Vendor Store</label>
              <select
                value={editBook.vendorName}
                onChange={(e) => setEditBook((p) => ({ ...p, vendorName: e.target.value }))}
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.storeName}>{v.storeName}</option>
                ))}
              </select>
            </div>
            <div className="ad-field">
              <label>Selling Price (₹)</label>
              <input
                type="number"
                value={editBook.sellingPrice}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, sellingPrice: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Available Quantity</label>
              <input
                type="number"
                value={editBook.availableQuantity}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, availableQuantity: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Listing Status</label>
              <select
                value={editBook.listingStatus}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, listingStatus: e.target.value }))
                }
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="ad-field ad-field--full">
              <label>Description</label>
              <textarea
                rows={2}
                value={editBook.description}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, description: e.target.value }))
                }
              />
            </div>
          </form>
        )}
      </AdminModal>

      {/* Manage Categories Modal */}
      <AdminModal
        open={catModalOpen}
        title="Manage Marketplace Categories"
        subtitle="Create or enable/disable storefront categories locally."
        onClose={() => setCatModalOpen(false)}
      >
        <form onSubmit={handleAddCategory} className="ad-toolbar">
          <input
            type="text"
            className="ad-input"
            style={{ flex: 1 }}
            placeholder="New category name (e.g. Rare Manuscripts)..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
          />
          <button type="submit" className="ad-btn ad-btn--primary">
            Add Category
          </button>
        </form>
        <div className="ad-activity-list">
          {categories.map((cat) => (
            <div key={cat.id} className="ad-activity-item">
              <div>
                <strong>{cat.name}</strong>
                <p>Slug: {cat.slug}</p>
              </div>
              <div className="ad-actions-cell">
                <AdminStatusBadge status={cat.active ? 'active' : 'inactive'} />
                <button
                  type="button"
                  className="ad-btn ad-btn--sm ad-btn--ghost"
                  onClick={() => {
                    const next = categories.map((c) =>
                      c.id === cat.id ? { ...c, active: !c.active } : c
                    );
                    onSaveCategories?.(next);
                  }}
                >
                  {cat.active ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </AdminModal>

      {/* Super Admin Authoritative Price Control Modal (Works on Published & Pending Books) */}
      <AdminModal
        open={Boolean(priceTarget)}
        title={priceTarget ? `Super Admin Price Control · ${priceTarget.bookName}` : ''}
        subtitle={
          priceTarget
            ? `${priceTarget.vendorName} · Status: ${priceTarget.listingStatus} — Saves immediately reflect on Customer Website`
            : ''
        }
        onClose={() => setPriceTarget(null)}
        maxWidth={640}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setPriceTarget(null)}
            >
              Cancel
            </button>
            <button type="submit" form="sa-price-control-form" className="ad-btn ad-btn--primary">
              <IndianRupee size={14} />
              <span>Save &amp; Reflect Price Live</span>
            </button>
          </>
        }
      >
        {priceTarget && (
          <div>
            <div className="ad-detail-kv">
              <div>
                <span>Previous Original MRP</span>
                <strong>{formatINR(priceTarget.originalPrice || priceTarget.sellingPrice)}</strong>
              </div>
              <div>
                <span>Previous Selling Price</span>
                <strong>{formatINR(priceTarget.sellingPrice)}</strong>
              </div>
              <div>
                <span>Updated Storefront Price Preview</span>
                <strong style={{ color: 'var(--ad-success)' }}>
                  {(() => {
                    const effSell = priceForm.removeDiscount
                      ? Number(priceForm.sellingPrice || 0)
                      : priceForm.discountPrice !== '' &&
                        Number(priceForm.discountPrice) < Number(priceForm.sellingPrice)
                      ? Number(priceForm.discountPrice)
                      : Number(priceForm.sellingPrice || 0);
                    const effOrig = priceForm.removeDiscount
                      ? effSell
                      : Math.max(effSell, Number(priceForm.originalPrice || effSell));
                    const pct = effOrig > effSell ? Math.round(((effOrig - effSell) / effOrig) * 100) : 0;
                    return `${formatINR(effSell)}${
                      pct > 0 ? ` (MRP ${formatINR(effOrig)} · ${pct}% OFF)` : ' (No Discount)'
                    }`;
                  })()}
                </strong>
              </div>
              <div>
                <span>Publish Authority</span>
                <strong>Super Admin Live Override</strong>
              </div>
            </div>

            <div className="ad-toolbar" style={{ marginBottom: '0.9rem' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>Quick Discount:</span>
              {[10, 15, 20, 25].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className="ad-btn ad-btn--sm ad-btn--pista"
                  onClick={() => applyQuickDiscountPct(pct)}
                >
                  <Tag size={12} />
                  <span>{pct}% OFF</span>
                </button>
              ))}
              <button
                type="button"
                className={`ad-btn ad-btn--sm ${priceForm.removeDiscount ? 'ad-btn--danger' : 'ad-btn--ghost'}`}
                onClick={() =>
                  setPriceForm((p) => ({
                    ...p,
                    originalPrice: Number(p.sellingPrice || priceTarget.sellingPrice),
                    discountPrice: '',
                    removeDiscount: true,
                    reason: p.reason || 'Discount removed by Super Admin',
                  }))
                }
              >
                Remove Discount
              </button>
            </div>

            <form id="sa-price-control-form" className="ad-form-grid" onSubmit={handleSavePriceSubmit}>
              {priceErr && (
                <div className="ad-field ad-field--full" style={{ color: 'var(--ad-danger)', fontSize: '0.8rem' }}>
                  {priceErr}
                </div>
              )}
              <div className="ad-field">
                <label>Original Price (MRP ₹)</label>
                <input
                  type="number"
                  min="1"
                  value={priceForm.originalPrice}
                  onChange={(e) =>
                    setPriceForm((p) => ({
                      ...p,
                      originalPrice: e.target.value,
                      removeDiscount: false,
                    }))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Selling Price (₹) *</label>
                <input
                  type="number"
                  min="1"
                  value={priceForm.sellingPrice}
                  onChange={(e) =>
                    setPriceForm((p) => ({ ...p, sellingPrice: e.target.value }))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Discount / Promo Offer Price (Optional ₹)</label>
                <input
                  type="number"
                  placeholder="Leave blank if selling price is final"
                  value={priceForm.discountPrice}
                  onChange={(e) =>
                    setPriceForm((p) => ({
                      ...p,
                      discountPrice: e.target.value,
                      removeDiscount: false,
                    }))
                  }
                />
              </div>
              <div className="ad-field">
                <label>Reason / Audit Note</label>
                <input
                  placeholder="e.g. Seasonal collector adjustment"
                  value={priceForm.reason}
                  onChange={(e) => setPriceForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </div>
            </form>

            {priceHistory.filter((h) => h.bookId === priceTarget.id).length > 0 && (
              <div style={{ marginTop: '1.1rem' }}>
                <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.84rem' }}>
                  Book Price Revision History
                </h4>
                <div className="ad-activity-list">
                  {priceHistory
                    .filter((h) => h.bookId === priceTarget.id)
                    .slice(0, 4)
                    .map((h) => (
                      <div key={h.id} className="ad-activity-item">
                        <div>
                          <strong>
                            {formatINR(h.previousSellingPrice)} → {formatINR(h.newSellingPrice)}
                          </strong>
                          <p>
                            {h.changedByRole} ({h.changedByName}) · {h.reason}
                          </p>
                        </div>
                        <small style={{ color: 'var(--ad-text-muted)', whiteSpace: 'nowrap' }}>
                          {h.timestamp}
                        </small>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Book Listing"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.bookName}" by ${deleteTarget.author} from the marketplace catalog?`
            : ''
        }
        confirmLabel="Remove Book"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          onDeleteBook?.(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
