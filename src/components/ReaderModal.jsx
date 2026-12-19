import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShoppingBag, Type } from 'lucide-react';
import { Button } from './Button/Button';
import { formatINR } from '../data/books';
import '../styles/ReaderModal.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

/**
 * Interactive Sample Reader Drawer / Modal so "Start Reading" and "Read Sample"
 * let visitors experience BOOKNOVA typography immediately in Stage 2.
 */
export function ReaderModal({ book, onClose, onAddToBag }) {
  const [fontScale, setFontScale] = useState('md');

  useEffect(() => {
    if (!book) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose]);

  return (
    <AnimatePresence>
      {book && (
        <motion.div
          className="bn-reader-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={`Reading sample for ${book.title}`}
        >
          <motion.article
            className="bn-reader-sheet"
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="bn-reader-sheet__top">
              <div>
                <span className="bn-reader-sheet__edition">{book.edition}</span>
                <h2 className="bn-heading bn-reader-sheet__title">{book.title}</h2>
                <p className="bn-reader-sheet__author">By {book.author}</p>
              </div>

              <div className="bn-reader-sheet__controls">
                <button
                  type="button"
                  className="bn-reader-ctrl"
                  onClick={() =>
                    setFontScale((prev) => (prev === 'md' ? 'lg' : 'md'))
                  }
                  title="Toggle reading size"
                  aria-label="Toggle reading text size"
                >
                  <Type size={16} />
                  <span>{fontScale === 'md' ? 'Aa' : 'AA'}</span>
                </button>

                <button
                  type="button"
                  className="bn-reader-ctrl bn-reader-ctrl--close"
                  onClick={onClose}
                  aria-label="Close reader"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className={`bn-reader-sheet__body is-${fontScale}`}>
              <p className="bn-reader-sheet__chapter">Chapter I · Opening Excerpt</p>
              {book.excerpt.map((paragraph, index) => (
                <p key={index} className="bn-reader-sheet__para">
                  {paragraph}
                </p>
              ))}
            </div>

            <footer className="bn-reader-sheet__footer">
              <span className="bn-reader-sheet__meta">
                {book.pages} pages · {book.readTime} reading time
              </span>
              <Button
                variant="primary"
                size="md"
                icon={ShoppingBag}
                iconPosition="left"
                onClick={() => {
                  onAddToBag?.(book);
                  onClose?.();
                }}
              >
                Acquire Edition · {formatINR(book.price)}
              </Button>
            </footer>
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
