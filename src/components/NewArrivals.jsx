import React from 'react';
import { motion } from 'framer-motion';
import { BookCover } from './BookCover/BookCover';
import { Button } from './Button/Button';
import { StarRating } from './StarRating';
import { PriceOffer } from './PriceOffer';
import '../styles/Sections.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

/**
 * New Arrivals editorial showcase grid.
 * Each card displays: Cover image -> Larger Title -> Smaller Author ->
 * Single-line truncated description (...) -> Price -> Add to Bag + Read buttons.
 */
export function NewArrivals({ books, onAddToBag, onStartReading, onReadBook }) {
  const newBooks = books.filter((book) => book.isNew).slice(0, 4);

  return (
    <section id="arrivals" className="bn-section bn-section--tinted">
      <div className="bn-container">
        <motion.div
          className="bn-section__head"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
        >
          <div>
            <h2 className="bn-heading bn-section__title">New Arrivals</h2>
          </div>
        </motion.div>

        <div className="bn-arrivals-grid">
          {newBooks.map((book, idx) => (
            <motion.article
              key={book.id}
              className="bn-arrival-card"
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.5,
                delay: idx * 0.06,
                ease: EDITORIAL_EASE,
              }}
              whileHover={{ y: -6 }}
            >
              <div
                className="bn-arrival-card__cover"
                onClick={() => onStartReading?.(book)}
              >
                <BookCover book={book} size="sm" showPages />
              </div>

              <div className="bn-arrival-card__content">
                <h3
                  className="bn-heading bn-arrival-card__title"
                  title={book.title}
                  onClick={() => onStartReading?.(book)}
                >
                  {book.title}
                </h3>
                <p className="bn-arrival-card__author">{book.author}</p>
                <div
                  className="bn-arrival-card__rating-row"
                  title={`${(Number(book.rating) || 4.5).toFixed(1)} out of 5 · ${(
                    book.ratingsCount || 1240
                  ).toLocaleString()} ratings`}
                >
                  <StarRating rating={book.rating} size={13} showValue />
                  <span className="bn-arrival-card__rating-count">
                    ({(book.ratingsCount || 1240).toLocaleString()})
                  </span>
                </div>
                <p
                  className="bn-arrival-card__desc"
                  title="Read full book content"
                  role="button"
                  tabIndex={0}
                  onClick={() => onStartReading?.(book)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStartReading?.(book);
                    }
                  }}
                >
                  {book.description}
                </p>

                <div className="bn-arrival-card__price-row">
                  <PriceOffer
                    price={book.price}
                    originalPrice={book.originalPrice}
                    discountPercent={book.discountPercent}
                  />
                </div>

                <div className="bn-arrival-card__actions">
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
                    Read
                  </Button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
