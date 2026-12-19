import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Eye, EyeOff, User, Mail, Lock, RotateCcw } from 'lucide-react';
import { registerWithJwt, parseDrfAuthError } from '../../services/authApi';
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
      el.scrollIntoView(true);
    }
  }, 220);
}

/**
 * Functional BOOKNOVA Sign-Up Form
 * Separate HTML <form> with full-name, email format, 8-char password & confirm match validation,
 * Show/Hide toggles, loading state, duplicate-submit guard, and Django REST Framework integration.
 */
export function SignUpForm({
  email,
  onChangeEmail,
  rememberMe: controlledRememberMe,
  onChangeRememberMe,
  onSuccess,
  onFlipToLogin,
  interactive = true,
  idPrefix = 'signup',
}) {
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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

  const inFlightRef = useRef(false);
  const meetsLength = password.length >= 8;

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
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.name = 'Full Name is required.';
    } else if (trimmedName.length < 2) {
      errors.name = 'Full Name must be at least 2 characters.';
    }

    if (!trimmedEmail) {
      errors.email = 'Email Address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm Password is required.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    return errors;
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

    setFieldErrors({});
    setSubmitError('');
    setStatusMessage('');
    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const result = await registerWithJwt({
        fullName,
        email,
        password,
        confirmPassword,
        rememberMe,
      });
      setRememberedEmail(email, rememberMe);

      if (result.requiresLogin) {
        setStatusMessage(
          'Your BookNova account has been created. Flip to Login to sign in with your new credentials.'
        );
        return;
      }

      onSuccess?.(result.user);
    } catch (err) {
      const parsed = parseDrfAuthError(
        err,
        'Unable to create your account right now. Please try again.'
      );
      setFieldErrors(parsed.fieldErrors);
      setSubmitError(parsed.message);
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`bn-book-form-sheet is-signup-mode ${!interactive ? 'is-mirror' : ''}`}
      aria-hidden={!interactive}
    >
      <div className="bn-book-form-header">
        <h1 className="bn-book-form-title">Create Your Account</h1>
      </div>

      <form className="bn-book-form" onSubmit={handleSubmit} noValidate>
        <div className={`bn-book-field ${fieldErrors.name ? 'has-error' : ''}`}>
          <label htmlFor={`${idPrefix}-name`}>Full Name</label>
          <div className="bn-book-input-wrap bn-book-input-wrap--boxed">
            <span className="bn-book-input-icon" aria-hidden="true">
              <User size={15} strokeWidth={1.75} />
            </span>
            <input
              id={`${idPrefix}-name`}
              name="fullName"
              type="text"
              required
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                clearErrorFor('name');
              }}
              onFocus={scrollInputForMobileKeyboard}
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? `${idPrefix}-name-err` : undefined}
              tabIndex={interactive ? 0 : -1}
            />
          </div>
          {fieldErrors.name && (
            <span id={`${idPrefix}-name-err`} className="bn-book-field-error">
              {fieldErrors.name}
            </span>
          )}
        </div>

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
              minLength={8}
              placeholder="Create a password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearErrorFor('password');
                if (fieldErrors.confirmPassword) {
                  clearErrorFor('confirmPassword');
                }
              }}
              onFocus={scrollInputForMobileKeyboard}
              autoComplete="new-password"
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
          <span className={`bn-book-field-hint ${meetsLength ? 'is-met' : ''}`}>
            Use at least 8 characters.
          </span>
          {fieldErrors.password && (
            <span id={`${idPrefix}-password-err`} className="bn-book-field-error">
              {fieldErrors.password}
            </span>
          )}
        </div>

        <div
          className={`bn-book-field ${fieldErrors.confirmPassword ? 'has-error' : ''}`}
        >
          <label htmlFor={`${idPrefix}-confirm`}>Confirm Password</label>
          <div className="bn-book-input-wrap bn-book-input-wrap--boxed bn-book-field__pw">
            <span className="bn-book-input-icon" aria-hidden="true">
              <RotateCcw size={14} strokeWidth={1.8} />
            </span>
            <input
              id={`${idPrefix}-confirm`}
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              required
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearErrorFor('confirmPassword');
              }}
              onFocus={scrollInputForMobileKeyboard}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? `${idPrefix}-confirm-err` : undefined
              }
              tabIndex={interactive ? 0 : -1}
            />
            <button
              type="button"
              className="bn-book-pw-toggle"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
              }
              tabIndex={interactive ? 0 : -1}
            >
              {showConfirmPassword ? (
                <EyeOff size={14} strokeWidth={1.85} />
              ) : (
                <Eye size={14} strokeWidth={1.85} />
              )}
              <span>{showConfirmPassword ? 'Hide' : 'Show'}</span>
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <span id={`${idPrefix}-confirm-err`} className="bn-book-field-error">
              {fieldErrors.confirmPassword}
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
              <span>Creating Account...</span>
            </span>
          ) : (
            'Create Account'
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
        <span>Already a member?</span>{' '}
        <button
          type="button"
          className="bn-book-switch-link"
          onClick={interactive ? onFlipToLogin : undefined}
          tabIndex={interactive ? 0 : -1}
        >
          Login
        </button>
      </div>
    </div>
  );
}
