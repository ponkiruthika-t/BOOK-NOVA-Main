import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { startSocialAuth } from '../../services/authApi';

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.62 0 3.07.56 4.21 1.64l3.15-3.15C17.45 1.77 14.96.8 12 .8 7.39.8 3.4 3.44 1.47 7.3l3.67 2.85C6.01 7.21 8.76 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.16 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.27c-.27 1.45-1.09 2.68-2.32 3.5l3.56 2.76c2.08-1.92 3.65-4.74 3.65-8.5z"
      />
      <path
        fill="#FBBC05"
        d="M5.14 14.45A6.96 6.96 0 0 1 4.78 12c0-.85.15-1.67.36-2.45L1.47 6.7A11.2 11.2 0 0 0 .8 12c0 1.81.43 3.52 1.2 5.03l3.14-2.58z"
      />
      <path
        fill="#34A853"
        d="M12 23.2c3.02 0 5.56-1 7.41-2.71l-3.56-2.76c-1 .67-2.28 1.07-3.85 1.07-3.24 0-5.99-2.17-6.96-5.11l-3.14 2.58C3.83 20.56 7.62 23.2 12 23.2z"
      />
    </svg>
  );
}

/**
 * Clean OR divider and Google authentication trigger matching BOOKNOVA reference layout.
 */
export function SocialAuthOptions({
  interactive = true,
  rememberMe = false,
  onError,
}) {
  const [connecting, setConnecting] = useState(false);

  const handleGoogle = async () => {
    if (!interactive || connecting) return;
    setConnecting(true);
    try {
      await startSocialAuth('google', { rememberMe });
    } catch (err) {
      onError?.(err?.message || 'Google sign-in is currently unavailable.');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="bn-book-social">
      <div className="bn-book-or-divider" aria-hidden="true">
        <span />
        <span>or</span>
        <span />
      </div>

      <button
        type="button"
        className="bn-book-google-btn"
        onClick={handleGoogle}
        disabled={!interactive || connecting}
        tabIndex={interactive ? 0 : -1}
      >
        {connecting ? (
          <>
            <Loader2 size={15} className="bn-book-spinner" />
            <span>Connecting to Google...</span>
          </>
        ) : (
          <>
            <GoogleMark />
            <span>Continue with Google</span>
          </>
        )}
      </button>
    </div>
  );
}
