import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BookCover } from './BookCover/BookCover';
import { Button } from './Button/Button';
import { StarRating } from './StarRating';
import { PriceOffer } from './PriceOffer';
import { CATEGORIES } from '../data/books';
import '../styles/Sections.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

/**
 * Browse Categories Section with interactive filter pills and book grid.
 */
export function Categories({ books, onAddToBag, onStartReading, onReadBook }) {
  const [selectedCategory, setSelectedCategory] = useState('All Editions');

  const filteredBooks =
    selectedCategory === 'All Editions'
      ? books
      : books.filter((book) => book.category === selectedCategory);

  return (
    <section id="categories" className="bn-section">
      <div className="bn-container">
        <motion.div
          className="bn-section__head"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
        >
          <div>
            <h2 className="bn-heading bn-section__title">Browse Categories</h2>
          </div>

          <div className="bn-filter-pills" role="tablist" aria-label="Filter by category">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`bn-filter-pill ${active ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </motion.div>

        <div className="bn-catalog-grid">
          {filteredBooks.map((book, idx) => (
            <motion.article
              key={book.id}
              className="bn-catalog-card"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.5,
                delay: Math.min(idx * 0.05, 0.25),
                ease: EDITORIAL_EASE,
              }}
              whileHover={{ y: -6 }}
            >
              <div
                className="bn-catalog-card__cover"
                onClick={() => onStartReading?.(book)}
              >
                <BookCover book={book} size="sm" showPages />
              </div>

              <div className="bn-catalog-card__body">
                <span className="bn-catalog-card__cat">{book.category}</span>
                <h3 className="bn-heading bn-catalog-card__title">{book.title}</h3>
                <p className="bn-catalog-card__author">{book.author}</p>
                <div className="bn-catalog-card__stars">
                  <StarRating rating={book.rating} size={12} />
                </div>

                <div className="bn-catalog-card__footer">
                  <div className="bn-catalog-card__price">
                    <PriceOffer
                      price={book.price}
                      originalPrice={book.originalPrice}
                      discountPercent={book.discountPercent}
                      compact
                    />
                  </div>
                  <div className="bn-catalog-card__btns">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => (onReadBook || onStartReading)?.(book)}
                    >
                      Read
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onAddToBag?.(book)}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
