import React from 'react';
import { formatINR } from '../data/books';

/**
 * Reusable Luxury INR Price, Struck Original MRP & Discount Offer Display.
 */
export function PriceOffer({
  price,
  originalPrice,
  discountPercent,
  compact = false,
  className = '',
}) {
  const hasOffer = Boolean(originalPrice && originalPrice > price && discountPercent > 0);

  return (
    <span className={`bn-price-offer ${compact ? 'is-compact' : ''} ${className}`}>
      <strong className="bn-price-offer__now">{formatINR(price)}</strong>
      {hasOffer && (
        <>
          <del className="bn-price-offer__mrp" aria-label={`Original price ${formatINR(originalPrice)}`}>
            {formatINR(originalPrice)}
          </del>
          <span className="bn-price-offer__badge">
            {discountPercent}% OFF
          </span>
        </>
      )}
    </span>
  );
}
