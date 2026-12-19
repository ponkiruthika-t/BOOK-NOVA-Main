import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Plus, Send, CheckCircle2 } from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

export function VendorSubmissionsSection({
  submissions = [],
  onEditSubmission,
  onQuickResubmit,
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [inspectSub, setInspectSub] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.author || '').toLowerCase().includes(q) ||
        String(s.isbn || '').toLowerCase().includes(q)
      );
    });
  }, [submissions, search, statusFilter]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const statusOptions = [
    { key: 'all', label: 'All Submissions' },
    { key: 'draft', label: 'Draft' },
    { key: 'pending_approval', label: 'Pending Approval' },
    { key: 'under_review', label: 'Under Review' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'published', label: 'Published' },
  ].map((t) => {
    const count =
      t.key === 'all'
        ? submissions.length
        : submissions.filter((s) => s.status === t.key).length;
    return {
      value: t.key,
      label: `${t.label} (${count})`,
    };
  });

  return (
    <div className="ad-center-wrap">
      <section className="ad-panel ad-panel--compact ad-panel--narrow" style={{ maxWidth: 840 }}>
        <div className="ad-panel__head">
          <h2>Book Submissions</h2>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            onClick={() => {
              onEditSubmission?.(null);
              navigate('/vendor/add-book');
            }}
          >
            <Plus size={15} />
            <span>New Book Submission</span>
          </button>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Search submitted book title, author, or ISBN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter submissions by status"
            icon={CheckCircle2}
            defaultVal="all"
            value={statusFilter}
            options={statusOptions}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact ad-table--books ad-table--tight">
            <thead>
              <tr>
                <th>Book</th>
                <th>Category</th>
                <th>Selling Price</th>
                <th className="ad-th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '1.35rem' }}>
                    No submissions in this status. Click “New Book Submission” to submit a book.
                  </td>
                </tr>
              ) : (
                paged.map((sub) => (
                  <tr key={sub.id}>
                    <td>
                      <button
                        type="button"
                        className="ad-book-cell ad-book-cell--compact ad-book-link"
                        onClick={() => setInspectSub(sub)}
                        title={`View details for ${sub.title}`}
                      >
                        <img
                          src={sub.coverImage}
                          alt={sub.title}
                          className="ad-book-thumb"
                        />
                        <div>
                          <strong>{sub.title}</strong>
                          <div style={{ fontSize: '0.72rem', color: 'var(--ad-text-muted)' }}>
                            {sub.author} · {sub.isbn}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td>{sub.category}</td>
                    <td><strong>{formatINR(sub.sellingPrice)}</strong></td>
                    <td className="ad-td-actions">
                      <div className="ad-actions-cell ad-actions-cell--center">
                        <button
                          type="button"
                          className="ad-btn ad-btn--icon-sm ad-btn--ghost"
                          onClick={() => setInspectSub(sub)}
                          title="View submission details"
                          aria-label={`View ${sub.title}`}
                        >
                          <Eye size={15} />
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

      <AdminModal
        open={Boolean(inspectSub)}
        title={inspectSub?.title}
        subtitle={inspectSub ? `Submission ${inspectSub.id}` : ''}
        onClose={() => setInspectSub(null)}
        maxWidth={640}
        footer={
          inspectSub && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setInspectSub(null)}>
                Close
              </button>
              {!['published', 'approved'].includes(inspectSub.status) && (
                <>
                  <button
                    type="button"
                    className="ad-btn ad-btn--pista"
                    onClick={() => {
                      onEditSubmission?.(inspectSub);
                      setInspectSub(null);
                      navigate('/vendor/add-book');
                    }}
                  >
                    <Pencil size={14} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="ad-btn ad-btn--primary"
                    onClick={() => {
                      onQuickResubmit?.(inspectSub);
                      setInspectSub(null);
                    }}
                  >
                    <Send size={14} />
                    <span>
                      {inspectSub.status === 'pending_approval'
                        ? 'Resend'
                        : 'Send for Approval'}
                    </span>
                  </button>
                </>
              )}
            </>
          )
        }
      >
        {inspectSub && (
          <div>
            <div className="ad-book-overview-row">
              <img
                src={inspectSub.coverImage}
                alt={inspectSub.title}
                style={{ width: 88, height: 124, objectFit: 'cover', borderRadius: 6 }}
              />
              <div className="ad-detail-kv" style={{ flex: 1, marginBottom: 0 }}>
                <div><span>Author</span><strong>{inspectSub.author}</strong></div>
                <div><span>ISBN</span><strong>{inspectSub.isbn}</strong></div>
                <div><span>Category</span><strong>{inspectSub.category}</strong></div>
                <div><span>Language</span><strong>{inspectSub.language}</strong></div>
                <div><span>Selling Price</span><strong>{formatINR(inspectSub.sellingPrice)}</strong></div>
                <div><span>Submission Date</span><strong>{inspectSub.submissionDate}</strong></div>
                <div><span>Digital File</span><strong>{inspectSub.digitalFile?.name || 'None attached'}</strong></div>
                <div><span>Status</span><AdminStatusBadge status={inspectSub.status} /></div>
              </div>
            </div>
            <div className="ad-activity-item is-unread" style={{ marginTop: '0.75rem' }}>
              <div>
                <strong>Super Admin Feedback</strong>
                <p>{inspectSub.adminFeedback || 'No review feedback added yet.'}</p>
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
