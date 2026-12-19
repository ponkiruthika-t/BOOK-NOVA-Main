import React from 'react';
import './BrandLogo.css';

/**
 * BOOKNOVA signature emblem: fanned open book papers crowned with an ascending
 * spark and constellation dots, paired cleanly with the BOOKNOVA wordmark.
 * Supports wave="hover" (default) and wave="always" (Splash / featured displays).
 */
export function BrandLogo({
  variant = 'dark',
  size = 'md',
  wave = 'hover',
  layout = 'row',
  showName = true,
  className = '',
  as = 'a',
  onClick,
}) {
  const RootTag = as;
  const rootProps =
    RootTag === 'a'
      ? { href: '#top', onClick }
      : { onClick };

  return (
    <RootTag
      {...rootProps}
      className={`bn-logo bn-logo--${variant} bn-logo--${size} bn-logo--wave-${wave} bn-logo--layout-${layout} ${className}`.trim()}
      aria-label={RootTag === 'a' ? 'BOOKNOVA home' : undefined}
    >
      <span className="bn-logo__crest" aria-hidden="true">
        <svg viewBox="0 0 64 52" fill="none">
          {/* Open book cradle base with central spine dip */}
          <path
            className="bn-logo__base"
            d="M2.5 44.8H25.2C27.8 44.8 29.2 47.0 32 47.0C34.8 47.0 36.2 44.8 38.8 44.8H61.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Lower horizontal stacked pages */}
          <path
            className="bn-logo__slab bn-logo__slab--left"
            d="M6.8 42.2H26.4C28.8 42.2 30.8 43.2 32 44.4C29.4 43.5 27.0 43.2 24.4 43.2H7.8Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__slab bn-logo__slab--right"
            d="M57.2 42.2H37.6C35.2 42.2 33.2 43.2 32 44.4C34.6 43.5 37.0 43.2 39.6 43.2H56.2Z"
            fill="currentColor"
          />

          {/* Left fanned open book papers (outer -> inner crown) */}
          <path
            className="bn-logo__leaf bn-logo__leaf--l1"
            d="M31.4 42.6C26.4 40.9 16.4 40.4 7.6 41.1L10.0 37.9C18.2 38.3 26.2 39.5 31.4 42.6Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__leaf bn-logo__leaf--l2"
            d="M31.2 41.5C25.8 37.5 17.5 35.3 9.6 34.2L12.8 30.4C19.8 32.1 26.5 35.6 31.2 41.5Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__leaf bn-logo__leaf--l3"
            d="M31.2 40.2C26.2 33.4 20.4 29.0 13.8 26.6L17.6 22.8C23.2 26.2 27.6 31.8 31.2 40.2Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__leaf bn-logo__leaf--l4"
            d="M31.3 39.2C28.4 30.6 24.4 24.2 19.8 20.6L24.4 17.6C27.8 23.0 29.8 30.2 31.3 39.2Z"
            fill="currentColor"
          />

          {/* Right fanned open book papers (outer -> inner crown) */}
          <path
            className="bn-logo__leaf bn-logo__leaf--r1"
            d="M32.6 42.6C37.6 40.9 47.6 40.4 56.4 41.1L54.0 37.9C45.8 38.3 37.8 39.5 32.6 42.6Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__leaf bn-logo__leaf--r2"
            d="M32.8 41.5C38.2 37.5 46.5 35.3 54.4 34.2L51.2 30.4C44.2 32.1 37.5 35.6 32.8 41.5Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__leaf bn-logo__leaf--r3"
            d="M32.8 40.2C37.8 33.4 43.6 29.0 50.2 26.6L46.4 22.8C40.8 26.2 36.4 31.8 32.8 40.2Z"
            fill="currentColor"
          />
          <path
            className="bn-logo__leaf bn-logo__leaf--r4"
            d="M32.7 39.2C35.6 30.6 39.6 24.2 44.2 20.6L39.6 17.6C36.2 23.0 34.2 30.2 32.7 39.2Z"
            fill="currentColor"
          />

          {/* Central ascending flame / spark */}
          <path
            className="bn-logo__spark"
            d="M32.5 11.2C35.4 14.6 35.0 19.0 31.8 23.3C29.0 19.5 29.6 15.0 32.5 11.2Z"
            fill="currentColor"
          />

          {/* Constellation sparkle dots above */}
          <g className="bn-logo__dots">
            <circle cx="24.2" cy="11.6" r="1.45" fill="currentColor" />
            <circle cx="20.4" cy="13.8" r="0.75" fill="currentColor" />
            <circle cx="22.8" cy="8.4" r="0.7" fill="currentColor" />
            <circle cx="27.2" cy="9.4" r="0.72" fill="currentColor" />
            <circle cx="30.8" cy="6.2" r="0.68" fill="currentColor" />
            <circle cx="34.2" cy="8.0" r="0.75" fill="currentColor" />
            <circle cx="37.6" cy="10.4" r="1.35" fill="currentColor" />
            <circle cx="40.0" cy="13.8" r="0.78" fill="currentColor" />
            <circle cx="41.2" cy="9.8" r="0.65" fill="currentColor" />
          </g>
        </svg>
      </span>
      {showName && <span className="bn-logo__name">BOOKNOVA</span>}
    </RootTag>
  );
}
