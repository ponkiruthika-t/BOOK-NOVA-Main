import React from 'react';
import { AdminModal, AdminStatusBadge } from '../AdminShared';
import { formatINR } from '../../../data/books';

/**
 * Shared Book Details modal for Vendor Dashboard directory rows.
 */
export function VendorBookDetailModal({
  book,
  showDescription = true,
  onClose,
  footer = null,
  children = null,
}) {
  const qty = Number(book?.availableQuantity ?? 0);
  const stockStatus = qty <= 0 ? 'Out of Stock' : qty <= 12 ? 'Low Stock' : 'In Stock';

  return (
    <AdminModal
      open={Boolean(book)}
      title={book?.bookName}
      subtitle={book ? `By ${book.author} · ISBN ${book.isbn}` : ''}
      onClose={onClose}
      footer={footer}
    >
      {book && (
        <div>
          <div className="ad-book-overview-row">
            <img
              src={book.coverImage}
              alt={book.bookName}
              style={{ width: 88, height: 124, objectFit: 'cover', borderRadius: 6 }}
            />
            <div className="ad-detail-kv" style={{ flex: 1, marginBottom: 0 }}>
              <div><span>Category</span><strong>{book.category}</strong></div>
              <div>
                <span>Vendor Price</span>
                <strong>{formatINR(book.vendorPrice ?? book.sellingPrice)}</strong>
              </div>
              <div><span>Format</span><strong>{book.format || 'Both'}</strong></div>
              <div><span>Available Stock</span><strong>{qty} units</strong></div>
              <div><span>Publisher</span><strong>{book.publisher || book.vendorName || '—'}</strong></div>
              <div>
                <span>Language &amp; Year</span>
                <strong>{book.language || 'English'} · {book.publicationYear || 2026}</strong>
              </div>
              <div><span>Stock Status</span><AdminStatusBadge status={stockStatus} /></div>
              <div><span>Listing Status</span><AdminStatusBadge status={book.listingStatus} /></div>
            </div>
          </div>

          {showDescription && book.description && (
            <p
              style={{
                margin: '0 0 0.75rem',
                fontSize: '0.83rem',
                lineHeight: 1.55,
                color: 'var(--ad-text-secondary)',
              }}
            >
              {book.description}
            </p>
          )}

          {children}
        </div>
      )}
    </AdminModal>
  );
}
