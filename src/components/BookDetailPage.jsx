import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Download,
  ShoppingBag,
  ArrowLeft,
  Heart,
  Star,
  Package,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { BookCover } from './BookCover/BookCover';
import { StarRating } from './StarRating';
import { PriceOffer } from './PriceOffer';
import { downloadBookEdition } from '../utils/downloadEdition';
import { fetchBookAccessDetail, isStoreBackendReady } from '../services/storeApi';
import '../styles/BookDetailPage.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

function cleanChapterHeading(title, idx) {
  const num = String(idx + 1).padStart(2, '0');
  const stripped = title.replace(/^Chapter\s*\d+\s*[·:-]?\s*/i, '').trim();
  return `${num} · ${stripped || title}`;
}

/**
 * Editorial Physical Book Overview / Detail Page styled in BOOKNOVA Forest Green & White.
 * Combines printed hardcover purchasing, Free Preview launch, and post-purchase digital entitlement.
 */
export function BookDetailPage({
  book,
  user = null,
  wishlistIds = [],
  purchasedBookIds = [],
  onBack,
  onAddToBag,
  onBuyPhysicalBook,
  onToggleWishlist,
  onReadBook,
  onDownloadBook,
}) {
  const [storeMeta, setStoreMeta] = useState(null);

  useEffect(() => {
    let active = true;
    setStoreMeta(null);
    if (!book?.id || !isStoreBackendReady()) return undefined;

    fetchBookAccessDetail(book.id)
      .then((detail) => {
        if (active && detail) setStoreMeta(detail);
      })
      .catch(() => {
        // Keep catalog metadata cleanly if store detail fetch fails
      });

    return () => {
      active = false;
    };
  }, [book?.id, user?.email]);

  if (!book) return null;

  const chapters = book.chapters || [
    { title: 'Chapter 1 · Opening', paragraphs: book.excerpt || [] },
  ];
  const isSaved = wishlistIds.includes(book.id);
  const hasAccess = Boolean(
    storeMeta?.has_access || purchasedBookIds.includes(book.id)
  );
  const previewLimit = storeMeta?.preview_limit ?? 2;
  const canDownload = Boolean(storeMeta?.downloadable_permitted);
  const inStock = storeMeta?.is_physical_available ?? true;
  const resumePage = storeMeta?.reading_progress?.last_page || 1;

  const handleDownload = () => {
    if (!hasAccess || !canDownload) return;
    downloadBookEdition(book);
    onDownloadBook?.(book);
  };

  return (
    <motion.section
      className="bn-detail-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
    >
      <div className="bn-container bn-detail-shell">
        {/* LEFT COLUMN RAIL: Cover, Offer Price, Physical Buy CTA & Print Specs */}
        <aside className="bn-detail-aside">
          <button
            type="button"
            className="bn-detail-back"
            onClick={onBack}
            aria-label="Go back"
            title="Back"
          >
            <ArrowLeft size={17} strokeWidth={1.9} />
          </button>

          <div className="bn-detail-cover-wrap">
            <BookCover book={book} size="lg" active showPages={false} />
          </div>

          <div className="bn-detail-price-row">
            <PriceOffer
              price={book.price}
              originalPrice={book.originalPrice}
              discountPercent={book.discountPercent}
              compact
            />
          </div>

          <button
            type="button"
            className="bn-detail-bag-btn"
            disabled={!inStock}
            onClick={() => (onBuyPhysicalBook ? onBuyPhysicalBook(book) : onAddToBag?.(book))}
          >
            <Package size={17} strokeWidth={1.85} />
            <span>{inStock ? 'Buy' : 'Out of Stock'}</span>
          </button>

          <button
            type="button"
            className="bn-detail-secondary-bag-btn"
            disabled={!inStock}
            onClick={() => onAddToBag?.(book)}
          >
            <ShoppingBag size={15} strokeWidth={1.85} />
            <span>Add to Bag</span>
          </button>

          {user && (
            <button
              type="button"
              className={`bn-detail-save-btn ${isSaved ? 'is-saved' : ''}`}
              onClick={() => onToggleWishlist?.(book)}
            >
              <Heart size={15} strokeWidth={1.85} />
              <span>{isSaved ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
            </button>
          )}

          <dl className="bn-detail-quick-grid">
            <div className="bn-detail-quick-item">
              <dt>Length</dt>
              <dd>{book.pages} pages</dd>
            </div>
            <div className="bn-detail-quick-item">
              <dt>Free Preview</dt>
              <dd>{previewLimit} pages free</dd>
            </div>
            <div className="bn-detail-quick-item">
              <dt>Language</dt>
              <dd>{book.language || 'English'}</dd>
            </div>
            <div className="bn-detail-quick-item">
              <dt>Published</dt>
              <dd>{book.year}</dd>
            </div>
          </dl>
        </aside>

        {/* RIGHT DETAILS CANVAS: Title, Free Preview & Physical Purchase, About, Contents & Reviews */}
        <div className="bn-detail-main">
          <header className="bn-detail-header">
            {hasAccess && (
              <span className="bn-detail-owned-pill">
                <CheckCircle2 size={14} strokeWidth={2.2} />
                <span>Purchased · Full Digital Edition Unlocked</span>
              </span>
            )}

            <h1 className="bn-heading bn-detail-title">{book.title}</h1>
            <p className="bn-detail-author">By {book.author}</p>

            <div className="bn-detail-rating-row">
              <StarRating rating={book.rating} size={15} showValue />
              <span className="bn-detail-reviews-meta">
                {(book.ratingsCount || 1240).toLocaleString()} ratings ·{' '}
                {(book.reviewsCount || 318).toLocaleString()} reviews
              </span>
            </div>

            <p className="bn-detail-fulfilment-note">
              Printed physical book delivered to your doorstep. Complete online reading access unlocks in My Library immediately after purchase.
            </p>

            <div className="bn-detail-action-btns">
              <button
                type="button"
                className="bn-detail-read-btn"
                onClick={() => onReadBook?.(book, 0, resumePage)}
              >
                <BookOpen size={16} strokeWidth={1.9} />
                <span>Read Now</span>
              </button>

              {hasAccess && canDownload && (
                <button
                  type="button"
                  className="bn-detail-download-btn"
                  onClick={handleDownload}
                >
                  <Download size={16} strokeWidth={1.9} />
                  <span>Download</span>
                </button>
              )}
            </div>
          </header>

          <section className="bn-detail-about" aria-labelledby="bn-about-heading">
            <h2 id="bn-about-heading" className="bn-detail-section-label">
              About This Book
            </h2>
            <p>{book.description}</p>
            <p>
              Blending atmospheric craft with {book.category.toLowerCase()} depth,{' '}
              {book.author} explores quiet transformation across{' '}
              {book.aboutNotes
                ? book.aboutNotes.charAt(0).toLowerCase() + book.aboutNotes.slice(1)
                : 'memorable chapters.'}
            </p>
          </section>

          <div className="bn-detail-bento-row">
            {/* Interactive Chapter Contents Card */}
            <section className="bn-detail-card" aria-labelledby="bn-contents-heading">
              <h2 id="bn-contents-heading" className="bn-detail-card__title">
                Contents
              </h2>
              <ul className="bn-detail-contents-list">
                {chapters.map((ch, idx) => {
                  const approxPage =
                    12 +
                    idx *
                      Math.max(
                        24,
                        Math.floor(book.pages / Math.max(2, chapters.length + 1))
                      );
                  const isLockedChapter = !hasAccess && idx > 0;
                  return (
                    <li key={ch.title}>
                      <button
                        type="button"
                        className="bn-detail-chapter-link"
                        onClick={() => onReadBook?.(book, idx)}
                      >
                        <span>{cleanChapterHeading(ch.title, idx)}</span>
                        <span className="bn-detail-chapter-page">
                          {isLockedChapter ? (
                            <Lock size={12} aria-label="Included after purchase" />
                          ) : (
                            `p. ${approxPage}`
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Reader Highlight Card */}
            <section className="bn-detail-card" aria-labelledby="bn-highlight-heading">
              <div className="bn-detail-highlight-head">
                <h2 id="bn-highlight-heading" className="bn-detail-card__title">
                  Reader Highlight
                </h2>
                <span className="bn-detail-highlight-score">
                  <span>{book.readerReview?.rating || '5.0'}</span>
                  <Star size={12} fill="currentColor" strokeWidth={1.8} />
                </span>
              </div>

              <blockquote className="bn-detail-highlight-quote">
                &ldquo;{book.readerReview?.quote || book.emotionalReason}&rdquo;
              </blockquote>

              <p className="bn-detail-highlight-reviewer">
                — {book.readerReview?.reviewer || 'Aarav Mehta'}, Verified Reader
              </p>
            </section>
          </div>

          {/* Publisher / ISBN / Edition / Physical & Digital Strip */}
          <dl className="bn-detail-specs-card">
            <div className="bn-detail-spec-col">
              <dt>Publisher</dt>
              <dd>{book.publisher || 'BookNova Press'}</dd>
            </div>
            <div className="bn-detail-spec-col">
              <dt>ISBN-13</dt>
              <dd>{book.isbn || '978-81-94820-14-7'}</dd>
            </div>
            <div className="bn-detail-spec-col">
              <dt>Print Binding</dt>
              <dd>{book.edition || 'Collector Hardcover'}</dd>
            </div>
            <div className="bn-detail-spec-col">
              <dt>Reader Bonus</dt>
              <dd>{hasAccess ? 'Digital Unlocked' : 'Free Preview Included'}</dd>
            </div>
          </dl>
        </div>
      </div>
    </motion.section>
  );
}
