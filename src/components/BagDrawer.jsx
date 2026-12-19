import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2 } from 'lucide-react';
import { Button } from './Button/Button';
import { PriceOffer } from './PriceOffer';
import { formatINR } from '../data/books';
import '../styles/Sections.css';

const EDITORIAL_EASE = [0.22, 1, 0.36, 1];

/**
 * Interactive Slide-over Reading Bag & Wishlist Drawer with INR totals.
 */
export function BagDrawer({
  open,
  activeTab = 'bag',
  onChangeTab,
  items,
  wishlistItems = [],
  ordersCount = 0,
  onClose,
  onRemoveItem,
  onAddToBag,
  onRemoveWishlist,
  onCheckout,
  onViewOrders,
}) {
  const total = items.reduce((sum, item) => sum + item.price, 0);
  const totalSavings = items.reduce(
    (sum, item) => sum + Math.max(0, (item.originalPrice || item.price) - item.price),
    0
  );

  const handleCheckout = () => {
    onClose?.();
    onCheckout?.();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="bn-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.aside
            className="bn-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Reading Bag and Wishlist"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="bn-drawer__head">
              <div className="bn-filter-pills">
                <button
                  type="button"
                  className={`bn-filter-pill ${activeTab === 'bag' ? 'is-active' : ''}`}
                  onClick={() => onChangeTab?.('bag')}
                >
                  Bag ({items.length})
                </button>
                <button
                  type="button"
                  className={`bn-filter-pill ${activeTab === 'wishlist' ? 'is-active' : ''}`}
                  onClick={() => onChangeTab?.('wishlist')}
                >
                  Wishlist ({wishlistItems.length})
                </button>
              </div>
              <button
                type="button"
                className="bn-drawer__close"
                onClick={onClose}
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </header>

            <div className="bn-drawer__body">
              {activeTab === 'wishlist' ? (
                wishlistItems.length === 0 ? (
                  <div className="bn-drawer__empty">
                    <p>Your wishlist is empty. Pull a spine from Book Corner and click Save.</p>
                  </div>
                ) : (
                  <ul className="bn-bag-list">
                    {wishlistItems.map((book) => (
                      <li key={book.id} className="bn-bag-item">
                        <div>
                          <strong className="bn-bag-item__title">{book.title}</strong>
                          <span className="bn-bag-item__meta">{book.author}</span>
                          <PriceOffer
                            price={book.price}
                            originalPrice={book.originalPrice}
                            discountPercent={book.discountPercent}
                            compact
                          />
                        </div>
                        <div className="bn-catalog-card__btns">
                          <button
                            type="button"
                            className="bn-search-row__btn"
                            onClick={() => onAddToBag?.(book)}
                          >
                            Move to Bag
                          </button>
                          <button
                            type="button"
                            className="bn-bag-item__remove"
                            onClick={() => onRemoveWishlist?.(book)}
                            aria-label={`Remove ${book.title} from wishlist`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              ) : items.length === 0 ? (
                <div className="bn-drawer__empty">
                  <p>Your reading bag is empty. Pull a spine from Book Corner or select an edition from the showcase.</p>
                  {ordersCount > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onClose?.();
                        onViewOrders?.();
                      }}
                    >
                      View Orders ({ordersCount})
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="bn-bag-list">
                  {items.map((item, idx) => (
                    <li key={`${item.id}-${idx}`} className="bn-bag-item">
                      <div>
                        <strong className="bn-bag-item__title">{item.title}</strong>
                        <span className="bn-bag-item__meta">{item.author}</span>
                        <PriceOffer
                          price={item.price}
                          originalPrice={item.originalPrice}
                          discountPercent={item.discountPercent}
                          compact
                        />
                      </div>
                      <button
                        type="button"
                        className="bn-bag-item__remove"
                        onClick={() => onRemoveItem?.(idx)}
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {activeTab === 'bag' && items.length > 0 && (
              <footer className="bn-drawer__foot">
                {totalSavings > 0 && (
                  <div className="bn-drawer__total">
                    <span>Offer Savings</span>
                    <strong>-{formatINR(totalSavings)}</strong>
                  </div>
                )}
                <div className="bn-drawer__total">
                  <span>Subtotal</span>
                  <strong>{formatINR(total)}</strong>
                </div>
                <Button variant="primary" size="md" onClick={handleCheckout}>
                  Proceed to Checkout
                </Button>
              </footer>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
