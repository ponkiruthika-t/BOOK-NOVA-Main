import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Eye, Pencil, Tag, CheckCircle2 } from 'lucide-react';
import {
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
  AdminStatusBadge,
} from '../AdminShared';
import { VendorBookDetailModal } from './VendorBookDetailModal';
import { formatINR } from '../../../data/books';

export function VendorMyBooksSection({
  books = [],
  categories = [],
  priceHistory = [],
  requirePriceApproval = true,
  onUpdateVendorBook,
  onRequestVendorPriceChange,
}) {
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [viewBook, setViewBook] = useState(null);
  const [editBook, setEditBook] = useState(null);

  useEffect(() => {
    const selectedId = location.state?.selectedBookId;
    if (!selectedId || books.length === 0) return;
    const match = books.find((b) => b.id === selectedId);
    if (match) {
      setViewBook(match);
    }
  }, [location.state, books]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (categoryFilter !== 'All' && b.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && b.listingStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        b.bookName.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
      );
    });
  }, [books, search, categoryFilter, statusFilter]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleEditSave = (e) => {
    e.preventDefault();
    const originalBook = books.find((b) => b.id === editBook.id);
    const priceChanged =
      originalBook &&
      (Number(editBook.sellingPrice) !== Number(originalBook.sellingPrice) ||
        Number(editBook.originalPrice) !== Number(originalBook.originalPrice) ||
        (editBook.discountPrice || null) !== (originalBook.discountPrice || null));

    if (priceChanged && onRequestVendorPriceChange) {
      onRequestVendorPriceChange(editBook.id, {
        originalPrice: Number(editBook.originalPrice || editBook.sellingPrice),
        sellingPrice: Number(editBook.sellingPrice),
        discountPrice:
          editBook.discountPrice !== '' && editBook.discountPrice !== null
            ? Number(editBook.discountPrice)
            : null,
        reason: editBook.priceReason || 'Updated via Vendor My Books',
      });
    }

    // Keep stock/description updates clean while preserving approved price if published book awaits approval
    const holdPriceForApproval =
      priceChanged && originalBook?.listingStatus === 'published' && requirePriceApproval;
    onUpdateVendorBook?.(
      holdPriceForApproval
        ? {
            ...editBook,
            originalPrice: originalBook.originalPrice,
            sellingPrice: originalBook.sellingPrice,
            discountPrice: originalBook.discountPrice,
          }
        : editBook,
      holdPriceForApproval
    );
    setEditBook(null);
  };

  return (
    <div className="ad-center-wrap">
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>My Books</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Search your book titles, author, or ISBN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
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
            label="Filter by status"
            icon={CheckCircle2}
            defaultVal="All"
            value={statusFilter}
            options={[
              { value: 'All', label: 'All Statuses' },
              { value: 'published', label: 'Published' },
              { value: 'approved', label: 'Approved' },
              { value: 'pending_approval', label: 'Pending Approval' },
            ]}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact ad-table--books">
            <thead>
              <tr>
                <th>Book</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th className="ad-th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '1.35rem' }}>
                    No books match your search.
                  </td>
                </tr>
              ) : (
                paged.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <button
                        type="button"
                        className="ad-book-cell ad-book-cell--compact ad-book-link"
                        onClick={() => setViewBook(b)}
                        title={`View details for ${b.bookName}`}
                      >
                        <img src={b.coverImage} alt={b.bookName} className="ad-book-thumb" />
                        <div>
                          <strong>{b.bookName}</strong>
                          <div style={{ fontSize: '0.72rem', color: 'var(--ad-text-muted)' }}>
                            {b.author} · {b.isbn}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td>{b.category}</td>
                    <td>
                      <div><strong>{formatINR(b.vendorPrice ?? b.sellingPrice)}</strong></div>
                      {b.priceManagedBy && (
                        <div style={{ fontSize: '0.68rem', color: 'var(--ad-success)' }}>
                          {b.priceManagedBy}
                        </div>
                      )}
                      {b.pendingVendorPrice && (
                        <div style={{ fontSize: '0.69rem', color: 'var(--ad-warning)' }}>
                          Pending Approval: {formatINR(b.pendingVendorPrice.sellingPrice)}
                        </div>
                      )}
                    </td>
                    <td>{b.availableQuantity} copies</td>
                    <td><AdminStatusBadge status={b.listingStatus} /></td>
                    <td className="ad-td-actions">
                      <div className="ad-actions-cell ad-actions-cell--center">
                        <button
                          type="button"
                          className="ad-btn ad-btn--icon-sm ad-btn--ghost"
                          onClick={() => setViewBook(b)}
                          title="View details"
                          aria-label={`View ${b.bookName}`}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--icon-sm ad-btn--pista"
                          onClick={() => setEditBook({ ...b })}
                          title="Edit book"
                          aria-label={`Edit ${b.bookName}`}
                        >
                          <Pencil size={15} />
                        </button>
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

      <VendorBookDetailModal
        book={viewBook}
        showDescription={false}
        onClose={() => setViewBook(null)}
        footer={
          viewBook && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setViewBook(null)}>
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => {
                  const target = { ...viewBook };
                  setViewBook(null);
                  setEditBook(target);
                }}
              >
                <Pencil size={14} />
                <span>Edit Book</span>
              </button>
            </>
          )
        }
      />

      <AdminModal
        open={Boolean(editBook)}
        title={`Edit Book · ${editBook?.bookName || ''}`}
        onClose={() => setEditBook(null)}
        footer={
          <>
            <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setEditBook(null)}>
              Cancel
            </button>
            <button type="submit" form="vd-edit-book" className="ad-btn ad-btn--primary">
              Save Changes
            </button>
          </>
        }
      >
        {editBook && (
          <form id="vd-edit-book" className="ad-form-grid" onSubmit={handleEditSave}>
            <div className="ad-field">
              <label>Original Price (MRP ₹)</label>
              <input
                type="number"
                value={editBook.originalPrice || editBook.sellingPrice}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, originalPrice: Number(e.target.value) }))
                }
              />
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
              <label>Discount Price (Optional ₹)</label>
              <input
                type="number"
                value={editBook.discountPrice ?? ''}
                onChange={(e) =>
                  setEditBook((p) => ({
                    ...p,
                    discountPrice: e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
              />
            </div>
            <div className="ad-field">
              <label>Available Stock</label>
              <input
                type="number"
                value={editBook.availableQuantity}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, availableQuantity: Number(e.target.value) }))
                }
              />
            </div>
            <div className="ad-field ad-field--full">
              <label>Price Change Note (If updating price)</label>
              <input
                value={editBook.priceReason || ''}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, priceReason: e.target.value }))
                }
                placeholder="Reason for adjusting price"
              />
            </div>
            <div className="ad-field ad-field--full">
              <label>Description</label>
              <textarea
                rows={3}
                value={editBook.description}
                onChange={(e) =>
                  setEditBook((p) => ({ ...p, description: e.target.value }))
                }
              />
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
