import React, { useId, useState } from 'react';
import { formatINR } from '../../data/books';
import './BookCover.css';

/**
 * Jewel-toned clothbound & gilded collector fallback artwork when no photo cover URL
 * is present or if an external image is unreachable.
 */
export function CoverArtwork({ type, palette }) {
  const { bgTop, bgBottom, accent, detail } = palette;
  const bgId = useId();
  const foilId = useId();

  return (
    <svg viewBox="0 0 320 430" preserveAspectRatio="xMidYMid slice" className="bn-cover__svg">
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={bgTop} />
          <stop offset="100%" stopColor={bgBottom} />
        </linearGradient>
        <linearGradient id={foilId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5DBA6" />
          <stop offset="50%" stopColor={accent} />
          <stop offset="100%" stopColor="#9E763B" />
        </linearGradient>
      </defs>

      <rect width="320" height="430" fill={`url(#${bgId})`} />

      <circle cx="160" cy="218" r="102" fill="none" stroke={`url(#${foilId})`} strokeWidth="1.2" strokeOpacity="0.65" />
      <circle cx="160" cy="218" r="78" fill="none" stroke={detail} strokeWidth="0.9" strokeOpacity="0.45" />

      {type === 'botanica' && (
        <g>
          <path d="M160 330V130" stroke={`url(#${foilId})`} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M160 278C120 264 96 228 96 196C128 198 150 228 160 278Z" fill={detail} fillOpacity="0.45" stroke={`url(#${foilId})`} strokeWidth="1.2" />
          <path d="M160 245C202 230 224 196 226 164C194 168 172 198 160 245Z" fill={detail} fillOpacity="0.58" stroke={`url(#${foilId})`} strokeWidth="1.2" />
          <path d="M160 198C132 184 118 156 118 134C142 138 154 164 160 198Z" fill={accent} fillOpacity="0.35" stroke={`url(#${foilId})`} strokeWidth="1.1" />
          <circle cx="160" cy="116" r="8" fill={`url(#${foilId})`} />
        </g>
      )}

      {type === 'dunes' && (
        <g>
          <circle cx="210" cy="148" r="34" fill={`url(#${foilId})`} fillOpacity="0.82" />
          <path d="M0 296 Q105 224 210 276 T320 250 L320 430 L0 430 Z" fill={detail} fillOpacity="0.48" />
          <path d="M0 336 Q125 272 245 316 T320 296 L320 430 L0 430 Z" fill="#000000" fillOpacity="0.22" />
          <path d="M40 245 H280" stroke={`url(#${foilId})`} strokeWidth="1" strokeOpacity="0.55" />
        </g>
      )}

      {type === 'monolith' && (
        <g>
          <rect x="122" y="138" width="76" height="172" rx="3" fill="#0B1321" fillOpacity="0.62" stroke={`url(#${foilId})`} strokeWidth="1.5" />
          <rect x="132" y="148" width="56" height="152" fill="none" stroke={detail} strokeWidth="0.9" strokeOpacity="0.6" />
          <circle cx="160" cy="182" r="14" fill={`url(#${foilId})`} fillOpacity="0.85" />
          <path d="M60 326 Q160 282 260 326" stroke={`url(#${foilId})`} strokeWidth="1.3" fill="none" />
        </g>
      )}

      {(type === 'arch' || type === 'atelier') && (
        <g>
          <path d="M74 334 V200 Q160 124 246 200 V334 Z" fill="#1B0C17" fillOpacity="0.35" stroke={`url(#${foilId})`} strokeWidth="1.4" />
          <path d="M104 334 V218 Q160 162 216 218 V334 Z" fill="none" stroke={detail} strokeWidth="1.1" strokeOpacity="0.7" />
          <polygon points="160,174 176,204 160,234 144,204" fill={`url(#${foilId})`} fillOpacity="0.82" />
        </g>
      )}

      {type === 'apogee' && (
        <g>
          <path d="M36 334 L126 198 L178 264 L224 174 L288 334 Z" fill="#0C1C15" fillOpacity="0.45" stroke={`url(#${foilId})`} strokeWidth="1.3" />
          <circle cx="160" cy="148" r="22" fill={`url(#${foilId})`} fillOpacity="0.75" />
        </g>
      )}

      {type === 'compass' && (
        <g>
          <ellipse cx="160" cy="218" rx="92" ry="34" transform="rotate(-24 160 218)" fill="none" stroke={`url(#${foilId})`} strokeWidth="1.3" />
          <ellipse cx="160" cy="218" rx="92" ry="34" transform="rotate(24 160 218)" fill="none" stroke={detail} strokeWidth="1.1" strokeOpacity="0.75" />
          <circle cx="160" cy="218" r="20" fill={`url(#${foilId})`} fillOpacity="0.88" />
        </g>
      )}

      {type === 'lantern' && (
        <g>
          <path d="M116 320 V222 L160 182 L204 222 V320 Z" fill="#0E1219" fillOpacity="0.52" stroke={`url(#${foilId})`} strokeWidth="1.4" />
          <rect x="148" y="256" width="24" height="34" rx="2" fill={`url(#${foilId})`} fillOpacity="0.88" />
          <circle cx="218" cy="154" r="18" fill={`url(#${foilId})`} fillOpacity="0.82" />
        </g>
      )}

      {type === 'wave' && (
        <g>
          <path d="M0 245 Q80 205 160 245 T320 245 V430 H0 Z" fill={detail} fillOpacity="0.34" />
          <path d="M0 285 Q90 250 180 285 T320 280 V430 H0 Z" fill={accent} fillOpacity="0.28" />
          <circle cx="160" cy="176" r="24" fill={`url(#${foilId})`} fillOpacity="0.84" />
        </g>
      )}
    </svg>
  );
}

/**
 * Clean Luxury Hardcover Book Component without seal badges.
 */
export function BookCover({
  book,
  size = 'md',
  active = false,
  showPages = true,
  showPrice = false,
  onClick,
  className = '',
}) {
  const {
    title,
    author,
    palette,
    artwork,
    coverImage,
    edition,
    price,
    originalPrice,
    discountPercent,
  } = book;
  const [imgError, setImgError] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 35 });

  const hasPhotoCover = Boolean(coverImage) && !imgError;

  const handlePointerMove = (e) => {
    if (!active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const resetPointer = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35 });
  };

  return (
    <article
      className={`bn-cover bn-cover--${size} ${active ? 'is-active' : ''} ${
        showPages ? 'has-pages' : ''
      } ${hasPhotoCover ? 'has-photo' : 'has-cloth'} ${className}`}
      onClick={onClick}
      onMouseMove={handlePointerMove}
      onMouseLeave={resetPointer}
      style={{
        '--cover-top': palette.bgTop,
        '--cover-bottom': palette.bgBottom,
        '--cover-accent': palette.accent,
        '--cover-ink': palette.ink,
        '--sheen-x': `${tilt.gx}%`,
        '--sheen-y': `${tilt.gy}%`,
        transform: active
          ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
          : undefined,
      }}
    >
      {showPages && <span className="bn-cover__pages" aria-hidden="true" />}

      <div className="bn-cover__face">
        <span className="bn-cover__spine" aria-hidden="true" />
        <span className="bn-cover__foil" aria-hidden="true" />
        <span className="bn-cover__sheen" aria-hidden="true" />

        <div className="bn-cover__art">
          {hasPhotoCover ? (
            <img
              src={coverImage}
              alt={`${title} by ${author} book cover`}
              className="bn-cover__photo"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
            />
          ) : (
            <CoverArtwork type={artwork} palette={palette} />
          )}
          <div className="bn-cover__vignette" aria-hidden="true" />
        </div>

        {!hasPhotoCover && (
          <header className="bn-cover__header">
            <span className="bn-cover__edition-tag">{edition}</span>
            <h3 className="bn-cover__title">{title}</h3>
            <p className="bn-cover__author">{author}</p>
          </header>
        )}

        {showPrice && (
          <footer className="bn-cover__footer">
            {discountPercent > 0 && (
              <span className="bn-cover__offer-pill">{discountPercent}% OFF</span>
            )}
            <span className="bn-cover__price">
              {formatINR(price)}
              {originalPrice > price && (
                <del className="bn-cover__price-mrp">{formatINR(originalPrice)}</del>
              )}
            </span>
          </footer>
        )}
      </div>
    </article>
  );
}
