import React from 'react';
import { Star } from 'lucide-react';

/**
 * Reusable star rating display using Lucide Star icons with crisp fractional fill.
 */
export function StarRating({ rating = 4.5, showValue = true, size = 14 }) {
  const numericRating = Number(rating) || 4.5;
  const fullCount = Math.floor(numericRating);
  const fraction = Math.max(0, Math.min(1, numericRating - fullCount));

  return (
    <span
      className="bn-stars"
      aria-label={`Rated ${numericRating.toFixed(1)} out of 5 stars`}
      title={`Rated ${numericRating.toFixed(1)} out of 5`}
    >
      <span className="bn-stars__icons" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((idx) => {
          const filled = idx < fullCount;
          const partial = !filled && idx === fullCount && fraction >= 0.2;

          if (partial) {
            return (
              <span
                key={idx}
                className="bn-star-partial"
                style={{ width: size, height: size }}
              >
                <Star
                  size={size}
                  strokeWidth={1.6}
                  className="bn-star-icon is-empty"
                  fill="none"
                />
                <span
                  className="bn-star-partial__fill"
                  style={{ width: `${Math.round(fraction * 100)}%` }}
                >
                  <Star
                    size={size}
                    strokeWidth={1.6}
                    className="bn-star-icon is-filled"
                    fill="currentColor"
                  />
                </span>
              </span>
            );
          }

          return (
            <Star
              key={idx}
              size={size}
              strokeWidth={1.6}
              className={`bn-star-icon ${filled ? 'is-filled' : 'is-empty'}`}
              fill={filled ? 'currentColor' : 'none'}
            />
          );
        })}
      </span>
      {showValue && (
        <span className="bn-stars__value">{numericRating.toFixed(1)}</span>
      )}
    </span>
  );
}
