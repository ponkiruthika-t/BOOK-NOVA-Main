import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo/BrandLogo';
import '../styles/SplashScreen.css';

const SPLASH_HOLD_MS = 1050;
const SPLASH_FADE_MS = 220;

/**
 * Full-screen BOOKNOVA opening Splash Screen featuring the waveable fanned-paper
 * emblem and Eurostile Extended Bold dark-green wordmark with zero-lag CSS dissolve.
 */
export function SplashScreen({ onFadeStart, onComplete }) {
  const [closing, setClosing] = useState(false);

  const beginDismiss = () => {
    setClosing((prev) => {
      if (prev) return prev;
      onFadeStart?.();
      window.setTimeout(() => {
        onComplete?.();
      }, SPLASH_FADE_MS);
      return true;
    });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      beginDismiss();
    }, SPLASH_HOLD_MS);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      className={`bn-splash ${closing ? 'is-closing' : ''}`}
      role="status"
      aria-label="Opening BOOKNOVA"
      onClick={beginDismiss}
    >
      <div className="bn-splash__glow" aria-hidden="true" />

      <div className="bn-splash__center">
        <BrandLogo
          as="div"
          variant="dark"
          size="splash"
          wave="always"
          layout="stack"
        />

        <div className="bn-splash__bar-track" aria-hidden="true">
          <span className="bn-splash__bar-fill" />
        </div>
      </div>
    </div>
  );
}
