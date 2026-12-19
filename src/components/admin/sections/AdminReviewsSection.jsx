import React, { useMemo, useState } from 'react';
import { Star, EyeOff, RotateCcw, Flag, Trash2 } from 'lucide-react';
import { AdminStatusBadge } from '../AdminShared';

export function AdminReviewsSection({
  websiteReviews = [],
  bookReviews = [],
  onToggleReviewVisibility,
  onDeleteReview,
}) {
  const [tab, setTab] = useState('website'); // 'website' | 'book'
  const [ratingFilter, setRatingFilter] = useState('All');
  const [reportedOnly, setReportedOnly] = useState(false);

  const activeList = tab === 'website' ? websiteReviews : bookReviews;

  const filtered = useMemo(() => {
    return activeList.filter((r) => {
      if (ratingFilter !== 'All' && Number(r.rating) !== Number(ratingFilter)) return false;
      if (reportedOnly && !r.reported) return false;
      return true;
    });
  }, [activeList, ratingFilter, reportedOnly]);

  const renderStars = (count) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#c5a267' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={13}
          fill={i <= count ? 'currentColor' : 'none'}
          strokeWidth={1.8}
        />
      ))}
    </span>
  );

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Reviews &amp; Ratings Moderation</h1>
          <p>
            Manage platform-level Website Reviews and edition-specific Book Reviews separately,
            including reported comments.
          </p>
        </div>
      </div>

      <div className="ad-tabs">
        <button
          type="button"
          className={`ad-tab ${tab === 'website' ? 'is-active' : ''}`}
          onClick={() => setTab('website')}
        >
          <span>Website Reviews</span>
          <span className="ad-tab__count">{websiteReviews.length}</span>
        </button>
        <button
          type="button"
          className={`ad-tab ${tab === 'book' ? 'is-active' : ''}`}
          onClick={() => setTab('book')}
        >
          <span>Book Reviews</span>
          <span className="ad-tab__count">{bookReviews.length}</span>
        </button>
      </div>

      <section className="ad-panel">
        <div className="ad-toolbar">
          <select
            className="ad-select"
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            aria-label="Filter by star rating"
          >
            <option value="All">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>

          <button
            type="button"
            className={`ad-btn ad-btn--sm ${reportedOnly ? 'ad-btn--danger' : 'ad-btn--pista'}`}
            onClick={() => setReportedOnly((prev) => !prev)}
          >
            <Flag size={13} />
            <span>{reportedOnly ? 'Showing Reported Only' : 'Filter Reported Reviews'}</span>
          </button>
        </div>

        <div className="ad-activity-list">
          {filtered.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
              No reviews match your current rating/moderation filter.
            </p>
          ) : (
            filtered.map((rev) => (
              <div
                key={rev.id}
                className={`ad-activity-item ${rev.reported ? 'is-unread' : ''}`}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {tab === 'website' ? (
                      <strong>{rev.headline}</strong>
                    ) : (
                      <strong>
                        {rev.bookName} · <small>{rev.vendorName}</small>
                      </strong>
                    )}
                    {renderStars(rev.rating)}
                    <AdminStatusBadge status={rev.status} />
                    {rev.reported && <AdminStatusBadge status="Rejected" label="Reported" />}
                  </div>

                  <p style={{ marginTop: 6, color: 'var(--ad-text)' }}>“{rev.comment}”</p>
                  {tab === 'website' && rev.suggestion && (
                    <p style={{ marginTop: 4 }}>
                      <strong>Suggestion:</strong> {rev.suggestion}
                    </p>
                  )}
                  <p style={{ marginTop: 4 }}>
                    By {rev.customerName} · {rev.reviewDate}
                  </p>
                </div>

                <div className="ad-actions-cell">
                  <button
                    type="button"
                    className="ad-btn ad-btn--sm ad-btn--ghost"
                    onClick={() => onToggleReviewVisibility?.(tab, rev.id)}
                  >
                    {rev.status === 'Hidden' ? (
                      <>
                        <RotateCcw size={13} />
                        <span>Restore</span>
                      </>
                    ) : (
                      <>
                        <EyeOff size={13} />
                        <span>Hide</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="ad-btn ad-btn--sm ad-btn--danger"
                    onClick={() => onDeleteReview?.(tab, rev.id)}
                    title="Delete Review"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
