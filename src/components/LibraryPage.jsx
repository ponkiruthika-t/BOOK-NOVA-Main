import React from 'react';
import { BookOpen, Download, ArrowRight } from 'lucide-react';
import { downloadBookEdition } from '../utils/downloadEdition';
import '../styles/CheckoutPages.css';

/**
 * Authenticated Customer Library & Digital Downloads Page.
 * Displays ONLY verified purchased books with reading progress and Continue Reading access.
 * Never unlocks unpurchased preview books.
 */
export function LibraryPage({
  initialTab = 'library',
  libraryBooks = [],
  onExplore,
  onReadBook,
  onDownloadBook,
}) {
  const isDownloadsView = initialTab === 'downloads';

  const visibleBooks = isDownloadsView
    ? libraryBooks.filter((b) => Boolean(b.can_download))
    : libraryBooks;

  return (
    <div className="bn-chk-page">
      <div className="bn-orders-wrap">
        <div className="bn-orders-head">
          <div>
            <h1 className="bn-orders-title">
              {isDownloadsView ? 'Digital Downloads' : 'My Library'}
            </h1>
            <p className="bn-orders-sub">
              {isDownloadsView
                ? 'Offline editions licensed and permitted for direct download.'
                : 'Complete digital reading access unlocked with your physical book purchases.'}
            </p>
          </div>
        </div>

        {visibleBooks.length === 0 ? (
          <div className="bn-order-empty">
            <h2>
              {isDownloadsView
                ? 'No Downloadable Editions Licensed Yet'
                : 'Your Library Is Empty'}
            </h2>
            <p>
              {isDownloadsView
                ? 'Purchased books grant full online reading in My Library. Offline file downloads appear here only for editions whose licence permits download.'
                : 'Purchase any physical printed book from BOOKNOVA to unlock its complete digital edition here.'}
            </p>
            <button
              type="button"
              className="bn-chk-primary-btn"
              onClick={onExplore}
            >
              <span>Explore Books</span>
              <ArrowRight size={16} strokeWidth={2} />
            </button>
          </div>
        ) : (
          <div className="bn-orders-list">
            {visibleBooks.map((book) => {
              const cover = book.cover_image || book.coverImage;
              const pct = book.progress_percent ?? 0;
              const lastPage = book.last_page || 1;
              const totalReaderPages = book.total_reader_pages || 4;

              return (
                <article key={book.id || book.slug} className="bn-order-card">
                  <div className="bn-order-card__items">
                    <div className="bn-order-item-row">
                      <div className="bn-order-item-thumb">
                        {cover ? (
                          <img
                            src={cover}
                            alt={`${book.title} cover`}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="bn-sum-thumb__fallback">{book.title}</div>
                        )}
                      </div>

                      <div className="bn-order-item-info">
                        <strong>{book.title}</strong>
                        <span>
                          {book.author} · Order #{book.order_number}
                        </span>

                        <div className="bn-lib-progress-wrap">
                          <div className="bn-lib-progress-bar">
                            <div
                              className="bn-lib-progress-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <small className="bn-lib-progress-label">
                            {pct > 0
                              ? `${pct}% read · Page ${lastPage} of ${totalReaderPages}`
                              : `0% read · Ready from Page 1 of ${totalReaderPages}`}
                          </small>
                        </div>
                      </div>

                      <div className="bn-order-item-btns">
                        <button
                          type="button"
                          className="bn-order-btn-read"
                          onClick={() => onReadBook?.(book, 0, lastPage)}
                        >
                          <BookOpen size={14} />
                          <span>Continue Reading</span>
                        </button>

                        {book.can_download && (
                          <button
                            type="button"
                            className="bn-order-btn-dl"
                            onClick={() => {
                              downloadBookEdition(book);
                              onDownloadBook?.(book);
                            }}
                          >
                            <Download size={14} />
                            <span>Download</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
