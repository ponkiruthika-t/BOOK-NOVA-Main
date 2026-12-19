import React, { useMemo, useState } from 'react';
import { formatINR } from '../../data/books';
import '../../styles/CheckoutPages.css';

const VARIANT_CHOICES = ['Digital eBook · PDF', 'First Hardcover · eBook'];

/**
 * Sticky Right-Side Order Summary shared across Checkout & Payment pages.
 * Mirrors the clean editorial summary panel with quantity badges, promo code input,
 * INR breakdown, and companion add-on suggestions.
 */
export function OrderSummaryPanel({
  items = [],
  allBooks = [],
  shippingCost = null,
  promoCode = '',
  promoDiscount = 0,
  onApplyPromo,
  onAddSuggestion,
}) {
  const [codeInput, setCodeInput] = useState(promoCode || '');
  const [promoMsg, setPromoMsg] = useState({ type: '', text: '' });
  const [selectedVariants, setSelectedVariants] = useState({});

  const groupedItems = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const existing = map.get(item.id);
      if (existing) {
        existing.qty += 1;
      } else {
        map.set(item.id, { book: item, qty: 1 });
      }
    });
    return Array.from(map.values());
  }, [items]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price, 0),
    [items]
  );

  const offerSavings = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.max(0, (item.originalPrice || item.price) - item.price),
        0
      ),
    [items]
  );

  const effectiveShipping = typeof shippingCost === 'number' ? shippingCost : 0;
  const finalTotal = Math.max(0, subtotal - promoDiscount + effectiveShipping);

  const upsellBooks = useMemo(() => {
    const inBagIds = new Set(items.map((item) => item.id));
    return allBooks.filter((book) => !inBagIds.has(book.id)).slice(0, 2);
  }, [allBooks, items]);

  const handlePromoSubmit = (e) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setPromoMsg({ type: 'err', text: 'Enter BOOKNOVA10 or FIRSTREAD to apply a discount.' });
      return;
    }

    if (cleaned === 'BOOKNOVA10') {
      const discount = Math.round(subtotal * 0.1);
      onApplyPromo?.(cleaned, discount);
      setPromoMsg({
        type: 'ok',
        text: `Applied BOOKNOVA10 (-${formatINR(discount)}).`,
      });
      return;
    }

    if (cleaned === 'FIRSTREAD') {
      const discount = Math.min(50, subtotal);
      onApplyPromo?.(cleaned, discount);
      setPromoMsg({
        type: 'ok',
        text: `Applied FIRSTREAD (-${formatINR(discount)}).`,
      });
      return;
    }

    setPromoMsg({
      type: 'err',
      text: 'Code not recognized. Try BOOKNOVA10 (10% off) or FIRSTREAD.',
    });
  };

  return (
    <div className="bn-sum-sticky">
      <div className="bn-sum-items">
        {groupedItems.map(({ book, qty }) => (
          <div key={book.id} className="bn-sum-item">
            <div className="bn-sum-thumb">
              {book.coverImage ? (
                <img
                  src={book.coverImage}
                  alt={`${book.title} cover`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="bn-sum-thumb__fallback"
                  style={{
                    background: `linear-gradient(155deg, ${
                      book.palette?.bgTop || '#173226'
                    }, ${book.palette?.bgBottom || '#234636'})`,
                  }}
                >
                  {book.title}
                </div>
              )}
              <span className="bn-sum-qty" aria-label={`Quantity ${qty}`}>
                {qty}
              </span>
            </div>

            <div className="bn-sum-item__meta">
              <strong>{book.title}</strong>
              <span>{book.edition || 'Digital Edition'}</span>
            </div>

            <span className="bn-sum-item__price">
              {formatINR(book.price * qty)}
            </span>
          </div>
        ))}
      </div>

      <form className="bn-sum-promo" onSubmit={handlePromoSubmit} noValidate>
        <input
          type="text"
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value);
            if (promoMsg.text) setPromoMsg({ type: '', text: '' });
          }}
          placeholder="Discount code or gift card"
          aria-label="Discount code or gift card"
        />
        <button type="submit" className="bn-sum-apply-btn">
          Apply
        </button>
      </form>
      {promoMsg.text && (
        <p className={`bn-sum-promo-msg ${promoMsg.type === 'ok' ? 'is-ok' : 'is-err'}`}>
          {promoMsg.text}
        </p>
      )}

      <div className="bn-sum-totals">
        <div className="bn-sum-row">
          <span>Subtotal</span>
          <span>{formatINR(subtotal)}</span>
        </div>

        {offerSavings > 0 && (
          <div className="bn-sum-row is-savings">
            <span>Edition Savings</span>
            <span>-{formatINR(offerSavings)}</span>
          </div>
        )}

        {promoDiscount > 0 && (
          <div className="bn-sum-row is-savings">
            <span>Promo ({promoCode})</span>
            <span>-{formatINR(promoDiscount)}</span>
          </div>
        )}

        <div className="bn-sum-row">
          <span>Shipping</span>
          <span>
            {shippingCost === null
              ? 'Enter shipping address'
              : shippingCost === 0
                ? 'Free'
                : formatINR(shippingCost)}
          </span>
        </div>

        <div className="bn-sum-total-row">
          <span>Total</span>
          <div className="bn-sum-total-val">
            <small>INR</small>
            <strong>{formatINR(finalTotal)}</strong>
          </div>
        </div>
      </div>

      {upsellBooks.length > 0 && (
        <div className="bn-sum-upsells" aria-label="Recommended companion editions">
          {upsellBooks.map((book) => {
            const chosenVariant =
              selectedVariants[book.id] || VARIANT_CHOICES[0];
            return (
              <div key={book.id} className="bn-sum-upsell-card">
                <div className="bn-sum-upsell-top">
                  <div className="bn-sum-upsell-thumb">
                    {book.coverImage ? (
                      <img
                        src={book.coverImage}
                        alt={`${book.title} cover`}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div
                        className="bn-sum-thumb__fallback"
                        style={{
                          background: `linear-gradient(155deg, ${
                            book.palette?.bgTop || '#173226'
                          }, ${book.palette?.bgBottom || '#234636'})`,
                        }}
                      >
                        {book.title}
                      </div>
                    )}
                  </div>

                  <div className="bn-sum-upsell-info">
                    <strong>{book.title}</strong>
                    <div className="bn-sum-upsell-price">
                      <span>{formatINR(book.price)}</span>
                      {book.discountPercent > 0 && (
                        <span className="bn-sum-save-pill">
                          Save {book.discountPercent}%
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="bn-sum-add-btn"
                    onClick={() =>
                      onAddSuggestion?.({ ...book, edition: chosenVariant })
                    }
                  >
                    Add
                  </button>
                </div>

                <select
                  className="bn-sum-variant-select"
                  value={chosenVariant}
                  onChange={(e) =>
                    setSelectedVariants((prev) => ({
                      ...prev,
                      [book.id]: e.target.value,
                    }))
                  }
                  aria-label={`Choose edition for ${book.title}`}
                >
                  {VARIANT_CHOICES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
