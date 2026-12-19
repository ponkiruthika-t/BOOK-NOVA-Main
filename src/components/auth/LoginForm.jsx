import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Eye, EyeOff, Mail, Lock } from 'lucide-react';
import {
  loginWithJwt,
  requestPasswordReset,
  parseDrfAuthError,
} from '../../services/authApi';
import {
  getRememberPreference,
  setRememberedEmail,
} from '../../services/tokenStorage';
import { SocialAuthOptions } from './SocialAuthOptions';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function scrollInputForMobileKeyboard(e) {
  const el = e.currentTarget;
  if (!el) return;
  window.setTimeout(() => {
    try {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch {
      // Fallback safely on older webviews
      el.scrollIntoView(true);
    }
  }, 220);
}

/**
 * Functional BOOKNOVA Login Form
 * Real HTML <form> with field-level validation, loading guard, Show/Hide password,
 * Remember Me persistence, Forgot Password, and Axios + SimpleJWT authentication.
 */
export function LoginForm({
  email,
  onChangeEmail,
  rememberMe: controlledRememberMe,
  onChangeRememberMe,
  onSuccess,
  onFlipToSignup,
  interactive = true,
  idPrefix = 'login',
}) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localRememberMe, setLocalRememberMe] = useState(() =>
    getRememberPreference()
  );

  const rememberMe =
    typeof controlledRememberMe === 'boolean'
      ? controlledRememberMe
      : localRememberMe;

  const setRememberMe = (next) => {
    if (onChangeRememberMe) {
      onChangeRememberMe(next);
    } else {
      setLocalRememberMe(next);
    }
  };

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);

  const inFlightRef = useRef(false);

  const clearErrorFor = (field) => {
    setSubmitError('');
    setStatusMessage('');
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validate = () => {
    const errors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email Address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password || !password.trim()) {
      errors.password = 'Password is required.';
    }

    return errors;
  };

  const handleForgotPassword = async () => {
    if (!interactive || submitting || resetting || inFlightRef.current) return;
    setSubmitError('');
    setStatusMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldErrors({
        email: 'Enter your Email Address above to request password reset.',
      });
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFieldErrors({ email: 'Please enter a valid email address.' });
      return;
    }

    setFieldErrors({});
    setResetting(true);
    try {
      const result = await requestPasswordReset({ email: trimmedEmail });
      setStatusMessage(result.message);
    } catch (err) {
      const parsed = parseDrfAuthError(
        err,
        'Unable to send password reset instructions.'
      );
      setSubmitError(parsed.message);
    } finally {
      setResetting(false);
    }
  };

  const authenticateReader = async (targetEmail, targetPassword) => {
    setFieldErrors({});
    setSubmitError('');
    setStatusMessage('');
    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const session = await loginWithJwt({
        email: targetEmail,
        password: targetPassword,
        rememberMe,
      });
      setRememberedEmail(targetEmail, rememberMe);
      onSuccess?.(session.user);
    } catch (err) {
      const parsed = parseDrfAuthError(
        err,
        'Unable to log in. Please verify your credentials and try again.'
      );
      setFieldErrors(parsed.fieldErrors);
      setSubmitError(parsed.message);
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!interactive || submitting || inFlightRef.current) return;

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError('');
      setStatusMessage('');
      return;
    }

    await authenticateReader(email, password);
  };

  return (
    <div
      className={`bn-book-form-sheet is-login-mode ${!interactive ? 'is-mirror' : ''}`}
      aria-hidden={!interactive}
    >
      <div className="bn-book-form-header">
        <h1 className="bn-book-form-title">Welcome Back</h1>
      </div>

      <form className="bn-book-form" onSubmit={handleSubmit} noValidate>
        <div className={`bn-book-field ${fieldErrors.email ? 'has-error' : ''}`}>
          <label htmlFor={`${idPrefix}-email`}>Email Address</label>
          <div className="bn-book-input-wrap bn-book-input-wrap--boxed">
            <span className="bn-book-input-icon" aria-hidden="true">
              <Mail size={15} strokeWidth={1.75} />
            </span>
            <input
              id={`${idPrefix}-email`}
              name="email"
              type="email"
              required
              placeholder="reader@booknova.in"
              value={email}
              onChange={(e) => {
                onChangeEmail?.(e.target.value);
                clearErrorFor('email');
              }}
              onFocus={scrollInputForMobileKeyboard}
              autoComplete="email"
              inputMode="email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? `${idPrefix}-email-err` : undefined}
              tabIndex={interactive ? 0 : -1}
            />
          </div>
          {fieldErrors.email && (
            <span id={`${idPrefix}-email-err`} className="bn-book-field-error">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div className={`bn-book-field ${fieldErrors.password ? 'has-error' : ''}`}>
          <label htmlFor={`${idPrefix}-password`}>Password</label>
          <div className="bn-book-input-wrap bn-book-input-wrap--boxed bn-book-field__pw">
            <span className="bn-book-input-icon" aria-hidden="true">
              <Lock size={15} strokeWidth={1.75} />
            </span>
            <input
              id={`${idPrefix}-password`}
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearErrorFor('password');
              }}
              onFocus={scrollInputForMobileKeyboard}
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? `${idPrefix}-password-err` : undefined
              }
              tabIndex={interactive ? 0 : -1}
            />
            <button
              type="button"
              className="bn-book-pw-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={interactive ? 0 : -1}
            >
              {showPassword ? (
                <EyeOff size={14} strokeWidth={1.85} />
              ) : (
                <Eye size={14} strokeWidth={1.85} />
              )}
              <span>{showPassword ? 'Hide' : 'Show'}</span>
            </button>
          </div>
          {fieldErrors.password && (
            <span id={`${idPrefix}-password-err`} className="bn-book-field-error">
              {fieldErrors.password}
            </span>
          )}
        </div>

        <div className="bn-book-options-row">
          <label className="bn-book-check" htmlFor={`${idPrefix}-remember`}>
            <input
              id={`${idPrefix}-remember`}
              name="rememberMe"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              tabIndex={interactive ? 0 : -1}
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            className="bn-book-forgot-btn"
            onClick={handleForgotPassword}
            disabled={resetting || submitting}
            tabIndex={interactive ? 0 : -1}
          >
            {resetting ? 'Sending...' : 'Forgot Password?'}
          </button>
        </div>

        {statusMessage && (
          <p className="bn-book-status-note" role="status">
            {statusMessage}
          </p>
        )}

        {submitError && (
          <p className="bn-book-error" role="alert">
            {submitError}
          </p>
        )}

        <motion.button
          type="submit"
          className="bn-book-submit-btn"
          disabled={submitting || !interactive}
          tabIndex={interactive ? 0 : -1}
          whileHover={interactive && !submitting ? { y: -1 } : undefined}
          whileTap={interactive && !submitting ? { scale: 0.99 } : undefined}
        >
          {submitting ? (
            <span className="bn-book-btn-loading">
              <Loader2 size={17} className="bn-book-spinner" />
              <span>Signing in...</span>
            </span>
          ) : (
            'Login'
          )}
        </motion.button>
      </form>

      <SocialAuthOptions
        interactive={interactive}
        rememberMe={rememberMe}
        onError={(msg) => {
          setStatusMessage('');
          setSubmitError(msg);
        }}
      />

      <div className="bn-book-switch-row">
        <span>New to BookNova?</span>{' '}
        <button
          type="button"
          className="bn-book-switch-link"
          onClick={interactive ? onFlipToSignup : undefined}
          tabIndex={interactive ? 0 : -1}
        >
          Sign Up
        </button>
      </div>
    </div>
  );
}
