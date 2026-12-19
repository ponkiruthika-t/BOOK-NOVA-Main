import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { BookCover, CoverArtwork } from './BookCover/BookCover';
import { Button } from './Button/Button';
import { StarRating } from './StarRating';
import { PriceOffer } from './PriceOffer';
import '../styles/BookCorner.css';

const FAST_EASE = [0.22, 1, 0.36, 1];

/**
 * Side-angled peeking cover on shelf spine so books display both their spine
 * AND angled front cover art while sitting on the Book Corner shelf.
 */
function ShelfBook({ book, isSelected = false, onClick }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = Boolean(book.coverImage) && !imgFailed;

  return (
    <motion.button
      type="button"
      className={`bn-shelf-book ${isSelected ? 'is-selected' : ''}`}
      style={{ '--book-spine-h': `${book.spineHeight}px` }}
      onClick={onClick}
      animate={isSelected ? { y: -10 } : { y: 0 }}
      whileHover={{ y: -10 }}
      transition={{ duration: 0.18, ease: FAST_EASE }}
      aria-pressed={isSelected}
      aria-label={`Pull ${book.title} off the shelf`}
    >
      {/* Colored Spine */}
      <span
        className="bn-spine"
        style={{ backgroundColor: book.spineColor }}
      >
        <span className="bn-spine__band" aria-hidden="true" />
        <span className="bn-spine__title">{book.title}</span>
        <span className="bn-spine__author">{book.spineAuthor}</span>
      </span>

      {/* Side-angle Front Cover Plane */}
      <span className="bn-shelf-book__side-cover" aria-hidden="true">
        {showPhoto ? (
          <img
            src={book.coverImage}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <CoverArtwork type={book.artwork} palette={book.palette} />
        )}
        <span className="bn-shelf-book__side-shade" />
      </span>
    </motion.button>
  );
}

/**
 * Expanded detail spread for a book pulled off the Book Corner shelf.
 */
function PulledBookCard({
  book,
  wishlistIds,
  user,
  onPutBack,
  onAddToBag,
  onStartReading,
  onReadBook,
  onToggleWishlist,
  compact = false,
}) {
  return (
    <motion.div
      className={`bn-pulled-spread ${compact ? 'is-compact-drawer' : ''}`}
      initial={{ opacity: 0, y: compact ? 10 : 0, x: compact ? 0 : -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      exit={{ opacity: 0, y: compact ? 8 : 0, scale: 0.98 }}
      transition={{ duration: 0.22, ease: FAST_EASE }}
    >
      {compact && (
        <button
          type="button"
          className="bn-pulled-close-btn"
          onClick={onPutBack}
          aria-label={`Put ${book.title} back on shelf`}
        >
          <X size={15} />
        </button>
      )}

      <div
        className="bn-pulled-cover"
        onClick={onPutBack}
        role="button"
        tabIndex={0}
        title="Click cover to place back on shelf"
        aria-label={`Put ${book.title} back on shelf`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPutBack();
          }
        }}
      >
        <BookCover book={book} size="md" active showPages />
      </div>

      <div className="bn-pulled-info">
        <span className="bn-pulled-info__category">{book.category}</span>
        <h3 className="bn-heading bn-pulled-info__title">{book.title}</h3>
        <p className="bn-pulled-info__desc">{book.description}</p>

        <dl className="bn-pulled-specs">
          <div className="bn-pulled-spec-row">
            <dt>Author</dt>
            <dd>{book.author}</dd>
          </div>
          <div className="bn-pulled-spec-row">
            <dt>Rating</dt>
            <dd>
              <StarRating rating={book.rating} />
            </dd>
          </div>
          <div className="bn-pulled-spec-row">
            <dt>Price</dt>
            <dd>
              <PriceOffer
                price={book.price}
                originalPrice={book.originalPrice}
                discountPercent={book.discountPercent}
                offerLabel={book.offerLabel}
                compact
              />
            </dd>
          </div>
        </dl>

        <div className="bn-pulled-info__actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onAddToBag?.(book)}
          >
            Add to Bag
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => (onReadBook || onStartReading)?.(book)}
          >
            Read Full Book
          </Button>
          {user && (
            <button
              type="button"
              className="bn-filter-pill"
              onClick={() => onToggleWishlist?.(book)}
            >
              {wishlistIds.includes(book.id) ? 'Saved' : 'Save'}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Interactive "Book Corner" Bookshelf.
 * - Desktop (> 900px): Opens pulled spread directly inline on the shelf.
 * - Mobile / Tablet (<= 900px): Keeps shelf horizontally swipeable and renders
 *   the pulled spread cleanly below the shelf at full container width with zero clipping.
 */
export function BookCorner({
  books,
  wishlistIds = [],
  user = null,
  onToggleWishlist,
  onAddToBag,
  onStartReading,
  onReadBook,
}) {
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [isCompactShelf, setIsCompactShelf] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 900px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 900px)');
    const sync = () => setIsCompactShelf(mq.matches);
    sync();
    if (mq.addEventListener) {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const shelfBooks = books.slice(0, 8);
  const selectedBook = shelfBooks.find((b) => b.id === selectedBookId) || null;

  const handleToggleBook = (bookId) => {
    setSelectedBookId((prev) => (prev === bookId ? null : bookId));
  };

  return (
    <section id="book-corner" className="bn-corner-section">
      <div className="bn-container">
        <div className="bn-corner__header">
          <h2 className="bn-heading bn-corner__title">Book Corner</h2>
          <p className="bn-corner__subtitle">
            A carefully curated shelf of books. Click a book to pull it off the shelf,
            click its cover to put it back.
          </p>
        </div>

        <div className="bn-shelf-wrap">
          <div className="bn-shelf" role="list" aria-label="Curated bookshelf">
            {shelfBooks.map((book) => {
              const isPulledInline = !isCompactShelf && selectedBookId === book.id;
              const isHighlightedOnShelf = isCompactShelf && selectedBookId === book.id;

              return (
                <div
                  key={book.id}
                  role="listitem"
                  className={`bn-shelf-slot ${isPulledInline ? 'is-pulled' : ''}`}
                >
                  {!isPulledInline ? (
                    <ShelfBook
                      book={book}
                      isSelected={isHighlightedOnShelf}
                      onClick={() => handleToggleBook(book.id)}
                    />
                  ) : (
                    <PulledBookCard
                      book={book}
                      wishlistIds={wishlistIds}
                      user={user}
                      onPutBack={() => handleToggleBook(book.id)}
                      onAddToBag={onAddToBag}
                      onStartReading={onStartReading}
                      onReadBook={onReadBook}
                      onToggleWishlist={onToggleWishlist}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="bn-shelf-ledge" aria-hidden="true" />

          {/* Mobile & Tablet full-width pulled spread directly below the shelf */}
          <AnimatePresence mode="wait">
            {isCompactShelf && selectedBook && (
              <div key={selectedBook.id} className="bn-shelf-mobile-detail">
                <PulledBookCard
                  book={selectedBook}
                  wishlistIds={wishlistIds}
                  user={user}
                  compact
                  onPutBack={() => setSelectedBookId(null)}
                  onAddToBag={onAddToBag}
                  onStartReading={onStartReading}
                  onReadBook={onReadBook}
                  onToggleWishlist={onToggleWishlist}
                />
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
