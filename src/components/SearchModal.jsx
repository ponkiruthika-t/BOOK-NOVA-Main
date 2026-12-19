import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { PriceOffer } from './PriceOffer';
import '../styles/Sections.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

/**
 * Live Catalog Search Modal triggered from Navbar Search button.
 */
export function SearchModal({ open, books, onClose, onSelectBook, onAddToBag }) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const trimmed = query.trim().toLowerCase();
  const matches = !trimmed
    ? books
    : books.filter(
        (b) =>
          b.title.toLowerCase().includes(trimmed) ||
          b.author.toLowerCase().includes(trimmed) ||
          b.category.toLowerCase().includes(trimmed)
      );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="bn-drawer-backdrop bn-search-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="bn-search-box"
            role="dialog"
            aria-modal="true"
            aria-label="Search books"
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bn-search-box__bar">
              <input
                type="search"
                autoFocus
                placeholder="Search by title, author, or category..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="bn-search-box__input"
              />
              <button
                type="button"
                className="bn-drawer__close"
                onClick={onClose}
                aria-label="Close search"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bn-search-results">
              {matches.length === 0 ? (
                <p className="bn-search-empty">No matching editions found.</p>
              ) : (
                matches.map((book) => (
                  <div key={book.id} className="bn-search-row">
                    <div
                      className="bn-search-row__info"
                      onClick={() => {
                        onSelectBook?.(book);
                        onClose?.();
                      }}
                    >
                      <strong>{book.title}</strong>
                      <span>
                        {book.author} · {book.category}
                      </span>
                    </div>
                    <div className="bn-search-row__actions">
                      <PriceOffer
                        price={book.price}
                        originalPrice={book.originalPrice}
                        discountPercent={book.discountPercent}
                        compact
                      />
                      <button
                        type="button"
                        className="bn-search-row__btn"
                        onClick={() => onAddToBag?.(book)}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
