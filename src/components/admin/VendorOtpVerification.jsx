import React, { useEffect, useRef, useState } from 'react';
import {
  MailCheck,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  Clock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  PencilLine,
} from 'lucide-react';

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

/**
 * Reusable 6-digit Email OTP Verification screen matching BookNova's editorial forest-green & white UI.
 * Supports Signup Verification, 2-Step Login Verification, and Password Reset Verification.
 */
export function VendorOtpVerification({
  maskedEmail,
  rawEmail,
  purpose = 'login', // 'signup' | 'login' | 'password_reset'
  expiresInSeconds = 300,
  resendCooldownSeconds = 45,
  verifying = false,
  resending = false,
  smtpConfigured = true,
  errorMessage = '',
  statusMessage = '',
  remainingAttempts = null,
  onVerifyOtp,
  onResendOtp,
  onChangeEmail,
  changeEmailLabel = 'Change Email',
}) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [expiryLeft, setExpiryLeft] = useState(expiresInSeconds || 300);
  const [cooldownLeft, setCooldownLeft] = useState(resendCooldownSeconds || 45);
  const inputRefs = useRef([]);

  // Sync timers cleanly whenever a new OTP challenge is issued
  useEffect(() => {
    setExpiryLeft(expiresInSeconds || 300);
  }, [expiresInSeconds, statusMessage]);

  useEffect(() => {
    setCooldownLeft(resendCooldownSeconds || 45);
  }, [resendCooldownSeconds, statusMessage]);

  useEffect(() => {
    inputRefs.current[0]?.focus?.();
  }, []);

  useEffect(() => {
    if (expiryLeft <= 0) return undefined;
    const id = window.setInterval(() => {
      setExpiryLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiryLeft]);

  useEffect(() => {
    if (cooldownLeft <= 0) return undefined;
    const id = window.setInterval(() => {
      setCooldownLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownLeft]);

  const otpString = digits.join('');
  const isExpired = expiryLeft <= 0;
  const canSubmit = otpString.length === 6 && !isExpired && !verifying;

  const focusBox = (idx) => {
    const clamped = Math.max(0, Math.min(5, idx));
    inputRefs.current[clamped]?.focus?.();
    inputRefs.current[clamped]?.select?.();
  };

  const handleBoxChange = (idx, rawValue) => {
    const onlyDigits = String(rawValue || '').replace(/\D/g, '');
    if (!onlyDigits) {
      setDigits((prev) => {
        const next = [...prev];
        next[idx] = '';
        return next;
      });
      return;
    }

    // Handle multi-digit mobile autofill or paste typed into a single cell
    if (onlyDigits.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < 6 && idx + offset < 6; offset += 1) {
        if (onlyDigits[offset]) {
          next[idx + offset] = onlyDigits[offset];
        }
      }
      setDigits(next);
      const nextFocus = Math.min(5, idx + onlyDigits.length);
      focusBox(nextFocus);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[idx] = onlyDigits;
      return next;
    });
    if (idx < 5) {
      focusBox(idx + 1);
    }
  };

  const handleBoxKeyDown = (idx, e) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        setDigits((prev) => {
          const next = [...prev];
          next[idx] = '';
          return next;
        });
      } else if (idx > 0) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[idx - 1] = '';
          return next;
        });
        focusBox(idx - 1);
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusBox(idx - 1);
    } else if (e.key === 'ArrowRight' && idx < 5) {
      e.preventDefault();
      focusBox(idx + 1);
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    const cleaned = pasted.replace(/\D/g, '').slice(0, 6);
    if (!cleaned) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < cleaned.length; i += 1) {
      next[i] = cleaned[i];
    }
    setDigits(next);
    focusBox(Math.min(5, cleaned.length - 1));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onVerifyOtp?.(otpString);
  };

  const handleResendClick = async () => {
    if (cooldownLeft > 0 || resending) return;
    const ok = await onResendOtp?.();
    if (ok !== false) {
      setDigits(['', '', '', '', '', '']);
      focusBox(0);
    }
  };

  const subtitleLabel =
    purpose === 'signup'
      ? 'We sent a 6-digit verification code to'
      : purpose === 'password_reset'
      ? 'Enter the recovery verification code sent to'
      : 'To complete vendor login, enter the 6-digit code sent to';

  return (
    <div className="ad-otp-wrap">
      <div className="ad-otp-brand-row">
        <span className="ad-otp-badge">
          <ShieldCheck size={13} />
          <span>Email OTP Security</span>
        </span>
      </div>

      <div className="ad-auth-head" style={{ marginBottom: '0.9rem' }}>
        <div className="ad-otp-heading-row">
          <span className="ad-otp-icon-circle" aria-hidden="true">
            <MailCheck size={18} />
          </span>
          <div>
            <h2>Verify Your Email</h2>
            <p>
              {subtitleLabel}{' '}
              <strong className="ad-otp-masked-email">
                {maskedEmail || rawEmail}
              </strong>
            </p>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`ad-auth-banner ${
            smtpConfigured ? 'ad-auth-banner--success' : 'ad-auth-banner--info'
          }`}
          style={{ marginBottom: '0.85rem' }}
        >
          {smtpConfigured ? (
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <span>{statusMessage}</span>
        </div>
      )}

      {(errorMessage || isExpired) && (
        <div className="ad-auth-banner ad-auth-banner--error" role="alert" style={{ marginBottom: '0.85rem' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <span>
              {isExpired
                ? 'This OTP has expired after 5 minutes. Click Resend OTP to receive a new code.'
                : errorMessage}
            </span>
            {remainingAttempts !== null && remainingAttempts > 0 && !isExpired && (
              <span className="ad-otp-attempts-sub">
                {' '}({remainingAttempts} attempt{remainingAttempts === 1 ? '' : 's'} remaining)
              </span>
            )}
          </div>
        </div>
      )}

      <form className="ad-otp-form" onSubmit={handleSubmit} noValidate>
        <div
          className={`ad-otp-boxes ${errorMessage ? 'has-error' : ''}`}
          role="group"
          aria-label="6-digit OTP verification code"
        >
          {digits.map((val, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={idx === 0 ? 6 : 1}
              value={val}
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ${idx + 1} of 6`}
              disabled={verifying}
              className={`ad-otp-box ${val ? 'is-filled' : ''}`}
              onChange={(e) => handleBoxChange(idx, e.target.value)}
              onKeyDown={(e) => handleBoxKeyDown(idx, e)}
              onPaste={handlePaste}
            />
          ))}
        </div>

        <div className="ad-otp-meta">
          <span className={`ad-otp-timer ${isExpired ? 'is-expired' : ''}`}>
            <Clock size={13} />
            <span>
              {isExpired
                ? 'Code expired'
                : `Expires in ${formatCountdown(expiryLeft)}`}
            </span>
          </span>

          <button
            type="button"
            className="ad-otp-resend-btn"
            disabled={cooldownLeft > 0 || resending}
            onClick={handleResendClick}
          >
            {resending ? (
              <>
                <Loader2 size={13} className="ad-otp-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <RefreshCw size={13} />
                <span>
                  {cooldownLeft > 0
                    ? `Resend OTP in ${cooldownLeft}s`
                    : 'Resend OTP'}
                </span>
              </>
            )}
          </button>
        </div>

        <button
          type="submit"
          className="ad-auth-submit"
          disabled={!canSubmit}
        >
          {verifying ? (
            <>
              <Loader2 size={16} className="ad-otp-spin" />
              <span>Verifying Code...</span>
            </>
          ) : (
            <>
              <span>Verify OTP</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>

        {onChangeEmail && (
          <div className="ad-otp-footer-links">
            <button
              type="button"
              className="ad-auth-link-btn ad-otp-change-btn"
              onClick={onChangeEmail}
              disabled={verifying}
            >
              <PencilLine size={13} />
              <span>{changeEmailLabel}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
