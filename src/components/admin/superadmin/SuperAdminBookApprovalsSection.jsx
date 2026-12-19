import React, { useMemo, useState } from 'react';
import {
  Eye,
  FileCheck2,
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Globe,
  FileText,
  Store,
  Image as ImageIcon,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

/**
 * Super Admin Dedicated Book Approvals Console
 * Bridges Vendor Submission -> Super Admin Review -> User Website Catalog Publishing.
 */
export function SuperAdminBookApprovalsSection({
  submissions = [],
  vendors = [],
  onReviewDecision,
}) {
  const [statusTab, setStatusTab] = useState('pending'); // 'pending' | 'approved' | 'rejected' | 'published' | 'all'
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [inspectSub, setInspectSub] = useState(null);
  const [inspectTab, setInspectTab] = useState('details'); // 'details' | 'images' | 'digital' | 'vendor'
  const [priceOverride, setPriceOverride] = useState({
    originalPrice: '',
    sellingPrice: '',
    discountPrice: '',
  });
  const [actionPrompt, setActionPrompt] = useState(null); // { sub, mode: 'reject' | 'corrections' }
  const [reasonText, setReasonText] = useState('');
  const [reasonErr, setReasonErr] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions
      .filter((s) => s.status !== 'draft')
      .filter((s) => {
        if (statusTab === 'pending') {
          return ['pending_approval', 'under_review'].includes(s.status);
        }
        if (statusTab === 'all') return true;
        return s.status === statusTab;
      })
      .filter((s) => {
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.author.toLowerCase().includes(q) ||
          s.vendorName.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      });
  }, [submissions, statusTab, search]);

  const pageSize = 7;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const queueOptions = [
    {
      value: 'pending',
      label: `Pending Approval / Review (${
        submissions.filter((s) => ['pending_approval', 'under_review'].includes(s.status)).length
      })`,
    },
    {
      value: 'approved',
      label: `Approved Ready to Publish (${
        submissions.filter((s) => s.status === 'approved').length
      })`,
    },
    {
      value: 'published',
      label: `Published Live (${submissions.filter((s) => s.status === 'published').length})`,
    },
    {
      value: 'rejected',
      label: `Rejected (${submissions.filter((s) => s.status === 'rejected').length})`,
    },
    {
      value: 'all',
      label: `All Submissions (${submissions.filter((s) => s.status !== 'draft').length})`,
    },
  ];

  const openInspector = (sub, initialTab = 'details') => {
    setInspectSub(sub);
    setInspectTab(initialTab);
    setPriceOverride({
      originalPrice: String(sub.originalPrice ?? sub.sellingPrice ?? ''),
      sellingPrice: String(sub.sellingPrice ?? ''),
      discountPrice: sub.discountPrice ? String(sub.discountPrice) : '',
    });
  };

  const openMandatoryFeedback = (sub, mode) => {
    setReasonText('');
    setReasonErr('');
    setActionPrompt({ sub, mode });
  };

  const submitMandatoryFeedback = (e) => {
    e.preventDefault();
    if (!reasonText.trim()) {
      setReasonErr(
        actionPrompt.mode === 'reject'
          ? 'Rejection reason is required before rejecting this book.'
          : 'Correction instructions are required when requesting changes.'
      );
      return;
    }
    onReviewDecision?.(actionPrompt.sub.id, actionPrompt.mode, reasonText.trim());
    setActionPrompt(null);
    setInspectSub(null);
  };

  const inspectVendor = inspectSub
    ? vendors.find((v) => v.id === inspectSub.vendorId)
    : null;

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Book Approvals &amp; Publishing</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 260px' }}
            placeholder="Search submitted title, author, vendor store, or category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter approvals queue"
            icon={FileCheck2}
            defaultVal="pending"
            value={statusTab}
            options={queueOptions}
            onChange={(val) => {
              setStatusTab(val);
              setPage(1);
            }}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Book Cover &amp; Title</th>
                <th>Author</th>
                <th>Vendor / Store Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Submission Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No submissions in this queue right now.
                  </td>
                </tr>
              ) : (
                paged.map((sub) => (
                  <tr
                    key={sub.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      openInspector(sub, 'details');
                    }}
                  >
                    <td>
                      <div className="ad-book-cell ad-book-cell--compact">
                        <img
                          src={sub.coverImage}
                          alt={sub.title}
                          className="ad-book-thumb"
                        />
                        <div>
                          <strong>{sub.title}</strong>
                          <div style={{ fontSize: '0.71rem', color: 'var(--ad-text-muted)' }}>
                            {sub.format} · Stock {sub.availableStock}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{sub.author}</td>
                    <td><strong>{sub.vendorName}</strong></td>
                    <td>{sub.category}</td>
                    <td><strong>{formatINR(sub.sellingPrice)}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{sub.submissionDate}</td>
                    <td><AdminStatusBadge status={sub.status} /></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--pista"
                          onClick={() => openInspector(sub, 'details')}
                        >
                          <Eye size={13} />
                          <span>Review</span>
                        </button>
                        {sub.status === 'approved' && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--primary"
                            onClick={() => onReviewDecision?.(sub.id, 'publish')}
                          >
                            <Globe size={13} />
                            <span>Publish</span>
                          </button>
                        )}
                        {['pending_approval', 'under_review'].includes(sub.status) && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--primary"
                            onClick={() => onReviewDecision?.(sub.id, 'publish')}
                            title="Approve and Publish directly onto Customer Website"
                          >
                            <CheckCircle2 size={13} />
                            <span>Publish Live</span>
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

      {/* Complete Submission Inspection Modal */}
      <AdminModal
        open={Boolean(inspectSub)}
        title={inspectSub ? `Inspect Submission · ${inspectSub.title}` : ''}
        subtitle={
          inspectSub
            ? `Submitted by ${inspectSub.vendorName} on ${inspectSub.submissionDate} · ISBN ${inspectSub.isbn}`
            : ''
        }
        onClose={() => setInspectSub(null)}
        maxWidth={780}
        footer={
          inspectSub && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div className="ad-actions-cell">
                <button
                  type="button"
                  className="ad-btn ad-btn--danger"
                  onClick={() => openMandatoryFeedback(inspectSub, 'reject')}
                >
                  <XCircle size={15} />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  className="ad-btn ad-btn--ghost"
                  onClick={() => openMandatoryFeedback(inspectSub, 'corrections')}
                >
                  <MessageSquareWarning size={15} />
                  <span>Request Corrections</span>
                </button>
              </div>
              <div className="ad-actions-cell">
                <button
                  type="button"
                  className="ad-btn ad-btn--pista"
                  onClick={() => {
                    onReviewDecision?.(inspectSub.id, 'approve', '', {
                      originalPrice: Number(priceOverride.originalPrice || inspectSub.originalPrice),
                      sellingPrice: Number(priceOverride.sellingPrice || inspectSub.sellingPrice),
                      discountPrice:
                        priceOverride.discountPrice !== ''
                          ? Number(priceOverride.discountPrice)
                          : null,
                    });
                    setInspectSub(null);
                  }}
                >
                  Approve Only
                </button>
                <button
                  type="button"
                  className="ad-btn ad-btn--primary"
                  onClick={() => {
                    onReviewDecision?.(inspectSub.id, 'publish', '', {
                      originalPrice: Number(priceOverride.originalPrice || inspectSub.originalPrice),
                      sellingPrice: Number(priceOverride.sellingPrice || inspectSub.sellingPrice),
                      discountPrice:
                        priceOverride.discountPrice !== ''
                          ? Number(priceOverride.discountPrice)
                          : null,
                    });
                    setInspectSub(null);
                  }}
                >
                  <Globe size={15} />
                  <span>Approve &amp; Publish to Website</span>
                </button>
              </div>
            </div>
          )
        }
      >
        {inspectSub && (
          <div>
            <div className="ad-tabs">
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'details' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('details')}
              >
                Book Info
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'images' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('images')}
              >
                <ImageIcon size={13} />
                <span>Preview Images ({1 + (inspectSub.additionalImages?.length || 0)})</span>
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'digital' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('digital')}
              >
                <FileText size={13} />
                <span>Preview Digital Files</span>
              </button>
              <button
                type="button"
                className={`ad-tab ${inspectTab === 'vendor' ? 'is-active' : ''}`}
                onClick={() => setInspectTab('vendor')}
              >
                <Store size={13} />
                <span>View Vendor Details</span>
              </button>
            </div>

            {inspectTab === 'details' && (
              <div>
                <div className="ad-detail-kv">
                  <div><span>Book Title</span><strong>{inspectSub.title}</strong></div>
                  <div><span>Author Name</span><strong>{inspectSub.author}</strong></div>
                  <div><span>Category &amp; Language</span><strong>{inspectSub.category} · {inspectSub.language}</strong></div>
                  <div><span>ISBN &amp; Publisher</span><strong>{inspectSub.isbn} · {inspectSub.publisher}</strong></div>
                  <div><span>Pricing</span><strong>MRP {formatINR(inspectSub.originalPrice)} / Selling {formatINR(inspectSub.sellingPrice)}</strong></div>
                  <div><span>Inventory &amp; Format</span><strong>{inspectSub.availableStock} copies · {inspectSub.format}</strong></div>
                </div>
                <p style={{ margin: '0 0 0.75rem', fontSize: '0.84rem', lineHeight: 1.55 }}>
                  {inspectSub.description}
                </p>
                <div className="ad-panel" style={{ padding: '0.85rem', backgroundColor: 'var(--ad-pista)', marginBottom: '0.75rem' }}>
                  <strong style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
                    Super Admin Pricing Override (Optional before publishing)
                  </strong>
                  <div className="ad-form-grid">
                    <div className="ad-field">
                      <label>Original Price (MRP ₹)</label>
                      <input
                        type="number"
                        value={priceOverride.originalPrice}
                        onChange={(e) =>
                          setPriceOverride((p) => ({ ...p, originalPrice: e.target.value }))
                        }
                      />
                    </div>
                    <div className="ad-field">
                      <label>Selling Price (₹)</label>
                      <input
                        type="number"
                        value={priceOverride.sellingPrice}
                        onChange={(e) =>
                          setPriceOverride((p) => ({ ...p, sellingPrice: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                </div>
                {inspectSub.adminFeedback && (
                  <div className="ad-activity-item is-unread">
                    <div>
                      <strong>Existing Review Feedback</strong>
                      <p>{inspectSub.adminFeedback}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {inspectTab === 'images' && (
              <div>
                <h4 style={{ margin: '0 0 0.65rem', fontSize: '0.86rem' }}>
                  Primary Cover &amp; Gallery Plates
                </h4>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <img
                    src={inspectSub.coverImage}
                    alt={inspectSub.title}
                    style={{
                      width: 140,
                      height: 196,
                      objectFit: 'cover',
                      borderRadius: 8,
                      border: '1px solid var(--ad-border-strong)',
                    }}
                  />
                  {(inspectSub.additionalImages || []).map((img, i) => (
                    <img
                      key={i}
                      src={img}
                      alt={`Spread ${i + 1}`}
                      style={{
                        width: 140,
                        height: 196,
                        objectFit: 'cover',
                        borderRadius: 8,
                        border: '1px solid var(--ad-border)',
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {inspectTab === 'digital' && (
              <div>
                {inspectSub.digitalFile ? (
                  <div className="ad-activity-item is-unread" style={{ flexDirection: 'column', gap: 10 }}>
                    <div>
                      <strong>{inspectSub.digitalFile.name}</strong>
                      <p>
                        Size: {inspectSub.digitalFile.size} · Status: {inspectSub.digitalFile.status}
                      </p>
                    </div>
                    <div
                      style={{
                        width: '100%',
                        padding: '0.85rem',
                        borderRadius: 8,
                        backgroundColor: 'var(--ad-surface)',
                        border: '1px solid var(--ad-border)',
                        fontSize: '0.82rem',
                        lineHeight: 1.6,
                      }}
                    >
                      <strong style={{ display: 'block', marginBottom: 4 }}>Digital Text Preview Sample:</strong>
                      {inspectSub.digitalFile.excerpt || 'Manuscript file attached cleanly for reader indexing.'}
                    </div>
                  </div>
                ) : (
                  <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.84rem' }}>
                    No digital PDF / ePub file was uploaded with this submission (Physical-only listing).
                  </p>
                )}
              </div>
            )}

            {inspectTab === 'vendor' && (
              <div>
                {inspectVendor ? (
                  <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
                    <div><span>Store Name</span><strong>{inspectVendor.storeName} ({inspectVendor.id})</strong></div>
                    <div><span>Owner</span><strong>{inspectVendor.ownerName}</strong></div>
                    <div><span>Email &amp; Phone</span><strong>{inspectVendor.email} · {inspectVendor.phone}</strong></div>
                    <div><span>Location</span><strong>{inspectVendor.city}, {inspectVendor.state} {inspectVendor.pincode}</strong></div>
                    <div><span>Store Status</span><AdminStatusBadge status={inspectVendor.status} /></div>
                    <div><span>Commission &amp; Rating</span><strong>{inspectVendor.commissionRate}% · {inspectVendor.rating || 'New'}★</strong></div>
                  </div>
                ) : (
                  <p style={{ margin: 0 }}>Vendor store details: {inspectSub.vendorName}</p>
                )}
              </div>
            )}
          </div>
        )}
      </AdminModal>

      {/* Mandatory Reason Modal for Reject / Request Corrections */}
      <AdminModal
        open={Boolean(actionPrompt)}
        title={
          actionPrompt?.mode === 'reject'
            ? `Reject Book · ${actionPrompt.sub.title}`
            : `Request Corrections · ${actionPrompt?.sub?.title || ''}`
        }
        subtitle="Provide clear feedback so the Vendor sees exact details in their Book Submissions list."
        onClose={() => setActionPrompt(null)}
        maxWidth={480}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setActionPrompt(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="sa-feedback-form"
              className={`ad-btn ad-btn--${
                actionPrompt?.mode === 'reject' ? 'danger' : 'primary'
              }`}
            >
              {actionPrompt?.mode === 'reject' ? 'Confirm Rejection' : 'Send Correction Request'}
            </button>
          </>
        }
      >
        <form id="sa-feedback-form" onSubmit={submitMandatoryFeedback}>
          <div className="ad-field">
            <label>
              {actionPrompt?.mode === 'reject'
                ? 'Rejection Reason *'
                : 'Correction Instructions *'}
            </label>
            <textarea
              rows={3}
              value={reasonText}
              onChange={(e) => {
                setReasonText(e.target.value);
                setReasonErr('');
              }}
              placeholder={
                actionPrompt?.mode === 'reject'
                  ? 'e.g. Missing valid ISBN proof or unverified cover rights...'
                  : 'e.g. Please upload clearer cover artwork and complete chapter synopsis...'
              }
            />
            {reasonErr && <small style={{ color: 'var(--ad-danger)' }}>{reasonErr}</small>}
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
