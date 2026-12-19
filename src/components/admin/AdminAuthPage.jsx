import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Clock,
  KeyRound,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo/BrandLogo';
import { SAMPLE_LOGIN_CREDENTIALS } from '../../data/sampleAuthData';
import { VendorOtpVerification } from './VendorOtpVerification';
import {
  registerVendorAndSendOtp,
  verifyVendorSignupOtp,
  loginPortalUnified,
  verifyVendorLoginOtp,
  resendVendorOtp,
  sendVendorForgotPasswordOtp,
  verifyVendorForgotPasswordOtp,
  resetVendorPasswordWithOtp,
  parseVendorAuthError,
} from '../../services/vendorAuthApi';
import {
  getPortalRememberPreference,
  setPortalRememberPreference,
  getPortalRememberedEmail,
  setPortalRememberedEmail,
} from '../../services/tokenStorage';
import '../../styles/AdminAuthPage.css';

/**
 * Multi-Role Admin Portal Authentication (Vendor Admin OTP Auth & Super Admin Control)
 * Connects Vendor Signup, 2-Step Vendor Login, and Vendor Forgot Password cleanly
 * to Django REST Framework Email OTP + SimpleJWT endpoints while preserving Super Admin UI.
 */
export function AdminAuthPage({
  initialAuthMode = 'login', // 'login' | 'signup'
  initialPortalRole = 'admin', // 'admin' | 'super_admin'
  onBackToStore,
  onAuthSuccess,
}) {
  const [authMode, setAuthMode] = useState(
    initialAuthMode === 'signup' ? 'signup' : 'login'
  );
  const [portalRole, setPortalRole] = useState(
    initialPortalRole === 'super_admin' ? 'super_admin' : 'admin'
  );

  // Login state
  const [identifier, setIdentifier] = useState(() => getPortalRememberedEmail());
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(
    () => getPortalRememberPreference() || Boolean(getPortalRememberedEmail())
  );
  const [showPassword, setShowPassword] = useState(false);

  // Vendor Sign Up state
  const [fullName, setFullName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);

  // Forgot password state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState('email'); // 'email' | 'otp' | 'reset'
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);

  // Shared OTP verification session state (used for signup, login, forgot password)
  const [otpChallenge, setOtpChallenge] = useState(null);
  // { purpose: 'signup' | 'login' | 'password_reset', email, maskedEmail, challengeToken, expiresIn, resendCooldown }
  const [otpRemainingAttempts, setOtpRemainingAttempts] = useState(null);
  const [otpResending, setOtpResending] = useState(false);

  // Completed vendor application confirmation screen state
  const [applicationSubmittedInfo, setApplicationSubmittedInfo] = useState(null);

  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSuper = portalRole === 'super_admin';

  const resetOtpFlow = () => {
    setOtpChallenge(null);
    setOtpRemainingAttempts(null);
    setOtpResending(false);
  };

  const switchMode = (nextMode) => {
    setAuthMode(nextMode);
    setForgotOpen(false);
    setForgotStep('email');
    setResetToken('');
    setApplicationSubmittedInfo(null);
    resetOtpFlow();
    setErrors({});
    setStatusMessage('');
    setErrorBanner('');
  };

  const handleRememberMeChange = (nextChecked) => {
    const enabled = Boolean(nextChecked);
    setKeepSignedIn(enabled);
    setPortalRememberPreference(enabled);
    if (!enabled) {
      setPortalRememberedEmail('', false);
    }
  };

  // -------------------------------------------------------------------------
  // UNIFIED PORTAL LOGIN SUBMIT
  // Works on one form for both Vendor Admin (2FA Email OTP) & Super Admin (JWT)
  // -------------------------------------------------------------------------
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmedId = identifier.trim();
    const normalizedEmail =
      trimmedId.toLowerCase() === 'vendor@gmail'
        ? 'vendor@gmail.com'
        : trimmedId;

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErrors.identifier = 'Enter your registered email address.';
    }
    if (!password || password.length < 4) {
      nextErrors.password = 'Enter your password.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setErrorBanner('');
    setStatusMessage('');
    setSubmitting(true);

    try {
      setPortalRememberPreference(keepSignedIn);
      setPortalRememberedEmail(normalizedEmail, keepSignedIn);
      const res = await loginPortalUnified({
        email: normalizedEmail,
        password,
        rememberMe: keepSignedIn,
      });
      setSubmitting(false);

      if (res.otpRequired) {
        setOtpRemainingAttempts(null);
        setOtpChallenge({
          purpose: 'login',
          email: normalizedEmail.toLowerCase(),
          maskedEmail: res.masked_email || normalizedEmail,
          challengeToken: res.challenge_token || '',
          expiresIn: res.expires_in_seconds || 300,
          resendCooldown: res.resend_cooldown_seconds || 45,
          rememberMe: keepSignedIn,
          smtpConfigured: res.smtp_configured !== false,
        });
        setStatusMessage(res.detail || 'Verification code sent to your email.');
        return;
      }

      onAuthSuccess?.(res.portalUser, 'login', keepSignedIn);
    } catch (err) {
      setSubmitting(false);
      const parsed = parseVendorAuthError(
        err,
        'Invalid email address or password.'
      );
      setErrorBanner(parsed.message);
    }
  };

  // -------------------------------------------------------------------------
  // STEP 1 VENDOR SIGNUP / SUPER ADMIN SIGNUP
  // -------------------------------------------------------------------------
  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmedName = fullName.trim();
    const trimmedStore = storeName.trim();
    const trimmedEmail = signupEmail.trim();
    const trimmedPhone = signupPhone.trim();

    if (!trimmedName || trimmedName.length < 2) {
      nextErrors.fullName = 'Full name is required.';
    }
    if (!isSuper && (!trimmedStore || trimmedStore.length < 2)) {
      nextErrors.storeName = 'Business name is required.';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.signupEmail = 'Enter a valid email address.';
    }
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 10) {
      nextErrors.signupPhone = 'Enter a valid 10-digit mobile number.';
    }
    if (!signupPassword || signupPassword.length < 8) {
      nextErrors.signupPassword = 'Use at least 8 characters.';
    }
    if (confirmPassword !== signupPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setErrorBanner('');
    setStatusMessage('');
    setSubmitting(true);
    setPortalRememberPreference(keepSignedIn);
    setPortalRememberedEmail(trimmedEmail, keepSignedIn);

    if (isSuper) {
      const initials = trimmedName
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('');
      setSubmitting(false);
      onAuthSuccess?.(
        {
          id: `adm-${Date.now()}`,
          name: trimmedName,
          storeName: 'BOOKNOVA HQ',
          email: trimmedEmail,
          phone: trimmedPhone,
          role: 'Super Admin',
          portalRole: 'super_admin',
          designation: 'Platform Owner',
          avatarInitials: initials || 'BN',
        },
        'signup',
        keepSignedIn
      );
      return;
    }

    try {
      const res = await registerVendorAndSendOtp({
        fullName: trimmedName,
        businessName: trimmedStore,
        email: trimmedEmail,
        phone: trimmedPhone,
        password: signupPassword,
        confirmPassword,
      });
      setSubmitting(false);
      setOtpRemainingAttempts(null);
      setOtpChallenge({
        purpose: 'signup',
        email: trimmedEmail.toLowerCase(),
        maskedEmail: res.masked_email || trimmedEmail,
        challengeToken: res.challenge_token || '',
        expiresIn: res.expires_in_seconds || 300,
        resendCooldown: res.resend_cooldown_seconds || 45,
        rememberMe: keepSignedIn,
        smtpConfigured: res.smtp_configured !== false,
      });
      setStatusMessage(
        res.detail || `A 6-digit verification code has been sent to ${res.masked_email}.`
      );
    } catch (err) {
      setSubmitting(false);
      const parsed = parseVendorAuthError(
        err,
        'Unable to submit vendor registration right now.'
      );
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
      setErrorBanner(parsed.message);
    }
  };

  // -------------------------------------------------------------------------
  // FORGOT PASSWORD STEP 1: SEND EMAIL OTP
  // -------------------------------------------------------------------------
  const handleForgotSendOtp = async (e) => {
    e.preventDefault();
    const cleaned = forgotEmail.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorBanner('Enter a valid registered email address first.');
      return;
    }

    setErrorBanner('');
    setStatusMessage('');
    setSubmitting(true);
    try {
      const res = await sendVendorForgotPasswordOtp({ email: cleaned });
      setSubmitting(false);
      setOtpRemainingAttempts(null);
      setOtpChallenge({
        purpose: 'password_reset',
        email: cleaned.toLowerCase(),
        maskedEmail: res.masked_email || cleaned,
        challengeToken: res.challenge_token || '',
        expiresIn: res.expires_in_seconds || 300,
        resendCooldown: res.resend_cooldown_seconds || 45,
        smtpConfigured: res.smtp_configured !== false,
      });
      setForgotStep('otp');
      setStatusMessage(res.detail || `Reset code sent to ${res.masked_email}.`);
    } catch (err) {
      setSubmitting(false);
      const parsed = parseVendorAuthError(
        err,
        'Unable to send password recovery OTP.'
      );
      setErrorBanner(parsed.message);
    }
  };

  // -------------------------------------------------------------------------
  // FORGOT PASSWORD STEP 3: CREATE NEW PASSWORD
  // -------------------------------------------------------------------------
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!newPassword || newPassword.length < 8) {
      nextErrors.newPassword = 'Use at least 8 characters.';
    }
    if (confirmNewPassword !== newPassword) {
      nextErrors.confirmNewPassword = 'Passwords do not match.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setErrorBanner('');
    setSubmitting(true);
    try {
      const res = await resetVendorPasswordWithOtp({
        email: forgotEmail,
        resetToken,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      setSubmitting(false);
      setForgotOpen(false);
      setForgotStep('email');
      setResetToken('');
      setNewPassword('');
      setConfirmNewPassword('');
      resetOtpFlow();
      setIdentifier(forgotEmail.trim().toLowerCase());
      setPassword('');
      setStatusMessage(
        res.detail || 'Password reset complete. Log in using your new password.'
      );
    } catch (err) {
      setSubmitting(false);
      const parsed = parseVendorAuthError(
        err,
        'Unable to reset password right now.'
      );
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
      setErrorBanner(parsed.message);
    }
  };

  // -------------------------------------------------------------------------
  // SHARED OTP VERIFY HANDLER (Signup / Login / Forgot Password)
  // -------------------------------------------------------------------------
  const handleVerifyOtpSubmit = async (otpCode) => {
    if (!otpChallenge) return;
    setErrorBanner('');
    setStatusMessage('');
    setSubmitting(true);

    try {
      if (otpChallenge.purpose === 'signup') {
        const res = await verifyVendorSignupOtp({
          email: otpChallenge.email,
          otp: otpCode,
          challengeToken: otpChallenge.challengeToken,
        });
        setSubmitting(false);
        resetOtpFlow();
        setApplicationSubmittedInfo({
          bookstoreName: res.bookstore_name || storeName || 'Your Bookstore',
          email: otpChallenge.email,
          detail:
            res.detail ||
            'Email verified successfully! Your vendor application is pending Super Admin approval.',
        });
      } else if (otpChallenge.purpose === 'login') {
        const persistSession =
          typeof otpChallenge.rememberMe === 'boolean'
            ? otpChallenge.rememberMe
            : keepSignedIn;
        const res = await verifyVendorLoginOtp({
          email: otpChallenge.email,
          otp: otpCode,
          challengeToken: otpChallenge.challengeToken,
          rememberMe: persistSession,
        });
        setSubmitting(false);
        resetOtpFlow();
        onAuthSuccess?.(res.portalUser, 'login', persistSession);
      } else if (otpChallenge.purpose === 'password_reset') {
        const res = await verifyVendorForgotPasswordOtp({
          email: otpChallenge.email,
          otp: otpCode,
          challengeToken: otpChallenge.challengeToken,
        });
        setSubmitting(false);
        setResetToken(res.reset_token || '');
        resetOtpFlow();
        setForgotStep('reset');
        setStatusMessage(res.detail || 'OTP verified. Create a new password.');
      }
    } catch (err) {
      setSubmitting(false);
      const parsed = parseVendorAuthError(
        err,
        'OTP verification failed. Please check the code and try again.'
      );
      setOtpRemainingAttempts(parsed.remainingAttempts);
      setErrorBanner(parsed.message);
    }
  };

  // -------------------------------------------------------------------------
  // SHARED OTP RESEND HANDLER (with rate-limit cooldown)
  // -------------------------------------------------------------------------
  const handleResendOtpRequest = async () => {
    if (!otpChallenge) return false;
    setOtpResending(true);
    setErrorBanner('');
    try {
      const res = await resendVendorOtp({
        email: otpChallenge.email,
        purpose: otpChallenge.purpose,
        challengeToken: otpChallenge.challengeToken,
      });
      setOtpResending(false);
      setOtpRemainingAttempts(null);
      setOtpChallenge((prev) =>
        prev
          ? {
              ...prev,
              maskedEmail: res.masked_email || prev.maskedEmail,
              challengeToken: res.challenge_token || prev.challengeToken,
              expiresIn: res.expires_in_seconds || 300,
              resendCooldown: res.resend_cooldown_seconds || 45,
              smtpConfigured: res.smtp_configured !== false,
            }
          : prev
      );
      setStatusMessage(
        res.detail || `New verification OTP sent to ${res.masked_email}.`
      );
      return true;
    } catch (err) {
      setOtpResending(false);
      const parsed = parseVendorAuthError(
        err,
        'Unable to resend verification OTP right now.'
      );
      setErrorBanner(parsed.message);
      return false;
    }
  };

  const renderRightContent = () => {
    // 1. Vendor Onboarding Submitted Confirmation Screen
    if (applicationSubmittedInfo) {
      return (
        <div className="ad-otp-submitted-card">
          <div className="ad-otp-submitted-icon">
            <CheckCircle2 size={24} />
          </div>
          <span className="ad-otp-status-chip">
            <Clock size={12} />
            <span>Pending Super Admin Approval</span>
          </span>
          <h3>Application Submitted for Review</h3>
          <p>
            <strong>{applicationSubmittedInfo.bookstoreName}</strong> ({applicationSubmittedInfo.email}) has been verified cleanly. Once the BookNova Super Admin approves your bookstore, you can log in using your password and Email OTP.
          </p>
          <button
            type="button"
            className="ad-auth-submit"
            onClick={() => {
              setApplicationSubmittedInfo(null);
              setIdentifier(applicationSubmittedInfo.email);
              setPassword('');
              setAuthMode('login');
              setStatusMessage(
                'Email verified! Log in after Super Admin approves your vendor account.'
              );
            }}
          >
            <span>Go to Vendor Login</span>
            <ArrowRight size={16} />
          </button>
        </div>
      );
    }

    // 2. Active Email OTP Verification Screen (Signup / Login / Forgot Password)
    if (otpChallenge) {
      return (
        <VendorOtpVerification
          maskedEmail={otpChallenge.maskedEmail}
          rawEmail={otpChallenge.email}
          purpose={otpChallenge.purpose}
          expiresInSeconds={otpChallenge.expiresIn}
          resendCooldownSeconds={otpChallenge.resendCooldown}
          verifying={submitting}
          resending={otpResending}
          smtpConfigured={otpChallenge.smtpConfigured !== false}
          errorMessage={errorBanner}
          statusMessage={statusMessage}
          remainingAttempts={otpRemainingAttempts}
          onVerifyOtp={handleVerifyOtpSubmit}
          onResendOtp={handleResendOtpRequest}
          changeEmailLabel={
            otpChallenge.purpose === 'signup'
              ? 'Change Email / Edit Details'
              : otpChallenge.purpose === 'password_reset'
              ? 'Change Recovery Email'
              : 'Use Different Email'
          }
          onChangeEmail={() => {
            resetOtpFlow();
            setErrorBanner('');
            setStatusMessage('');
            if (otpChallenge.purpose === 'password_reset') {
              setForgotStep('email');
            }
          }}
        />
      );
    }

    // 3. Forgot Password -> Set New Password Step
    if (authMode === 'login' && forgotOpen && forgotStep === 'reset') {
      return (
        <form className="ad-auth-forgot-box" onSubmit={handleResetPasswordSubmit} noValidate>
          <div className="ad-otp-heading-row" style={{ alignItems: 'center' }}>
            <span className="ad-otp-icon-circle" style={{ width: 34, height: 34 }}>
              <KeyRound size={16} />
            </span>
            <div>
              <h4>Create New Password</h4>
              <p>Previous password-reset OTPs have been invalidated.</p>
            </div>
          </div>

          {errorBanner && (
            <div className="ad-auth-banner ad-auth-banner--error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errorBanner}</span>
            </div>
          )}

          <div className="ad-auth-field">
            <label htmlFor="ad-reset-pass">New Password (min 8 characters)</label>
            <div className={`ad-auth-input-wrap has-toggle ${errors.newPassword ? 'has-error' : ''}`}>
              <input
                id="ad-reset-pass"
                type={showResetPass ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter strong new password"
              />
              <button
                type="button"
                className="ad-auth-eye"
                onClick={() => setShowResetPass((p) => !p)}
                aria-label={showResetPass ? 'Hide password' : 'Show password'}
              >
                {showResetPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {errors.newPassword && <span className="ad-auth-err">{errors.newPassword}</span>}
          </div>

          <div className="ad-auth-field">
            <label htmlFor="ad-reset-cpass">Confirm New Password</label>
            <div className={`ad-auth-input-wrap ${errors.confirmNewPassword ? 'has-error' : ''}`}>
              <input
                id="ad-reset-cpass"
                type={showResetPass ? 'text' : 'password'}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>
            {errors.confirmNewPassword && (
              <span className="ad-auth-err">{errors.confirmNewPassword}</span>
            )}
          </div>

          <div className="ad-auth-forgot-actions">
            <button
              type="button"
              className="ad-auth-btn-secondary"
              onClick={() => {
                setForgotOpen(false);
                setForgotStep('email');
                setResetToken('');
                setErrors({});
                setErrorBanner('');
              }}
            >
              Cancel
            </button>
            <button type="submit" className="ad-auth-btn-sm" disabled={submitting}>
              {submitting ? 'Updating Password...' : 'Save New Password'}
            </button>
          </div>
        </form>
      );
    }

    // 4. Unified Login Form + Unified Sign-Up Form (both Vendor & Super Admin on one form)
    return (
      <>
        {authMode === 'login' ? (
          <>
            <div className="ad-auth-head">
              <div className="ad-auth-head__row">
                <h2>Vendor Login</h2>
              </div>
            </div>

            {statusMessage && (
              <div className="ad-auth-banner ad-auth-banner--success" style={{ marginBottom: '0.9rem' }}>
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{statusMessage}</span>
              </div>
            )}

            {errorBanner && (
              <div className="ad-auth-banner ad-auth-banner--error" role="alert" style={{ marginBottom: '0.9rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errorBanner}</span>
              </div>
            )}

            {forgotOpen ? (
              <form className="ad-auth-forgot-box" onSubmit={handleForgotSendOtp} noValidate>
                <h4>Reset Vendor Credentials</h4>
                <p>
                  Enter your registered email address to receive a 6-digit verification code.
                </p>
                <div className="ad-auth-input-wrap">
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="meera@leafandspine.in"
                    />
                </div>
                <div className="ad-auth-demo-row">
                  <span>Sample Vendor:</span>
                  <button
                    type="button"
                    className="ad-auth-demo-pill"
                    onClick={() => {
                      setForgotEmail(SAMPLE_LOGIN_CREDENTIALS.vendor.email);
                      setErrorBanner('');
                    }}
                  >
                    {SAMPLE_LOGIN_CREDENTIALS.vendor.email}
                  </button>
                </div>
                <div className="ad-auth-forgot-actions">
                  <button
                    type="button"
                    className="ad-auth-btn-secondary"
                    onClick={() => {
                      setForgotOpen(false);
                      setErrorBanner('');
                      setStatusMessage('');
                    }}
                  >
                    Back to Login
                  </button>
                  <button type="submit" className="ad-auth-btn-sm" disabled={submitting}>
                    {submitting ? 'Sending OTP...' : 'Send Verification OTP'}
                  </button>
                </div>
              </form>
            ) : (
              <form className="ad-auth-form" onSubmit={handleLoginSubmit} noValidate>
                <div className="ad-auth-field">
                  <label htmlFor="ad-login-id">Email Address</label>
                  <div
                    className={`ad-auth-input-wrap ${
                      errors.identifier ? 'has-error' : ''
                    }`}
                  >
                    <input
                      id="ad-login-id"
                      type="email"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (errors.identifier) {
                          setErrors((p) => ({ ...p, identifier: '' }));
                        }
                      }}
                      placeholder="vendor@gmail.com or admin@gmail.com"
                      autoComplete="username"
                    />
                  </div>
                  {errors.identifier && (
                    <span className="ad-auth-err">{errors.identifier}</span>
                  )}
                </div>

                <div className="ad-auth-field">
                  <label htmlFor="ad-login-pass">Password</label>
                  <div
                    className={`ad-auth-input-wrap has-toggle ${
                      errors.password ? 'has-error' : ''
                    }`}
                  >
                    <input
                      id="ad-login-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) {
                          setErrors((p) => ({ ...p, password: '' }));
                        }
                      }}
                      placeholder="••••••••••••"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="ad-auth-eye"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="ad-auth-err">{errors.password}</span>
                  )}
                </div>

                <div className="ad-auth-meta-row">
                  <label className="ad-auth-check" htmlFor="ad-login-remember">
                    <input
                      id="ad-login-remember"
                      name="rememberMe"
                      type="checkbox"
                      checked={keepSignedIn}
                      onChange={(e) => handleRememberMeChange(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    className="ad-auth-link-btn"
                    onClick={() => {
                      setForgotEmail(identifier);
                      setForgotOpen(true);
                      setForgotStep('email');
                      setErrorBanner('');
                      setStatusMessage('');
                    }}
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  className="ad-auth-submit"
                  disabled={submitting}
                >
                  <span>{submitting ? 'Logging In...' : 'Login'}</span>
                  <ArrowRight size={16} />
                </button>
              </form>
            )}

            <div className="ad-auth-switch-footer">
              <span>Need new portal access?</span>
              <button
                type="button"
                className="ad-auth-link-btn"
                onClick={() => {
                  setPortalRole('admin');
                  switchMode('signup');
                }}
              >
                Create Vendor / Admin Account
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="ad-auth-head">
              <h2>Create Admin &amp; Vendor Account</h2>
            </div>

            {errorBanner && (
              <div className="ad-auth-banner ad-auth-banner--error" role="alert" style={{ marginBottom: '0.9rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errorBanner}</span>
              </div>
            )}

            <form className="ad-auth-form" onSubmit={handleSignupSubmit} noValidate>
              <div className="ad-auth-row-2">
                <div className="ad-auth-field">
                  <label htmlFor="ad-signup-name">Full Name</label>
                  <div
                    className={`ad-auth-input-wrap ${
                      errors.fullName ? 'has-error' : ''
                    }`}
                  >
                    <input
                      id="ad-signup-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errors.fullName) setErrors((p) => ({ ...p, fullName: '' }));
                      }}
                      placeholder="Aarav Nair"
                    />
                  </div>
                  {errors.fullName && (
                    <span className="ad-auth-err">{errors.fullName}</span>
                  )}
                </div>

                <div className="ad-auth-field">
                  <label htmlFor="ad-signup-phone">Phone Number</label>
                  <div
                    className={`ad-auth-input-wrap ${
                      errors.signupPhone ? 'has-error' : ''
                    }`}
                  >
                    <input
                      id="ad-signup-phone"
                      type="tel"
                      value={signupPhone}
                      onChange={(e) => {
                        setSignupPhone(e.target.value);
                        if (errors.signupPhone) setErrors((p) => ({ ...p, signupPhone: '' }));
                      }}
                      placeholder="+91 98450 11220"
                    />
                  </div>
                  {errors.signupPhone && (
                    <span className="ad-auth-err">{errors.signupPhone}</span>
                  )}
                </div>
              </div>

              <div className={!isSuper ? 'ad-auth-row-2' : undefined}>
                <div className="ad-auth-field">
                  <label htmlFor="ad-signup-role">Account Role</label>
                  <div className="ad-auth-input-wrap">
                    <select
                      id="ad-signup-role"
                      value={portalRole}
                      onChange={(e) => {
                        setPortalRole(e.target.value);
                        setErrors({});
                        setErrorBanner('');
                      }}
                    >
                      <option value="admin">Vendor Admin (Bookstore)</option>
                      <option value="super_admin">Super Admin (Platform Owner)</option>
                    </select>
                  </div>
                </div>

                {!isSuper && (
                  <div className="ad-auth-field">
                    <label htmlFor="ad-signup-store">Business Name</label>
                    <div
                      className={`ad-auth-input-wrap ${
                        errors.storeName ? 'has-error' : ''
                      }`}
                    >
                      <input
                        id="ad-signup-store"
                        type="text"
                        value={storeName}
                        onChange={(e) => {
                          setStoreName(e.target.value);
                          if (errors.storeName) setErrors((p) => ({ ...p, storeName: '' }));
                        }}
                        placeholder="Malabar Literary Co."
                      />
                    </div>
                    {errors.storeName && (
                      <span className="ad-auth-err">{errors.storeName}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="ad-auth-field">
                <label htmlFor="ad-signup-email">Email Address</label>
                <div
                  className={`ad-auth-input-wrap ${
                    errors.signupEmail ? 'has-error' : ''
                  }`}
                >
                  <input
                    id="ad-signup-email"
                    type="email"
                    value={signupEmail}
                    onChange={(e) => {
                      setSignupEmail(e.target.value);
                      if (errors.signupEmail) setErrors((p) => ({ ...p, signupEmail: '' }));
                    }}
                    placeholder={isSuper ? 'director@booknova.in' : 'owner@bookstore.in'}
                  />
                </div>
                {errors.signupEmail && (
                  <span className="ad-auth-err">{errors.signupEmail}</span>
                )}
              </div>

              <div className="ad-auth-row-2">
                <div className="ad-auth-field">
                  <label htmlFor="ad-signup-pass">Password (min 8 chars)</label>
                  <div
                    className={`ad-auth-input-wrap has-toggle ${
                      errors.signupPassword ? 'has-error' : ''
                    }`}
                  >
                    <input
                      id="ad-signup-pass"
                      type={showSignupPass ? 'text' : 'password'}
                      value={signupPassword}
                      onChange={(e) => {
                        setSignupPassword(e.target.value);
                        if (errors.signupPassword) {
                          setErrors((p) => ({ ...p, signupPassword: '' }));
                        }
                      }}
                      placeholder="Create password"
                    />
                    <button
                      type="button"
                      className="ad-auth-eye"
                      onClick={() => setShowSignupPass((prev) => !prev)}
                      aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                    >
                      {showSignupPass ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {errors.signupPassword && (
                    <span className="ad-auth-err">{errors.signupPassword}</span>
                  )}
                </div>

                <div className="ad-auth-field">
                  <label htmlFor="ad-signup-cpass">Confirm Password</label>
                  <div
                    className={`ad-auth-input-wrap ${
                      errors.confirmPassword ? 'has-error' : ''
                    }`}
                  >
                    <input
                      id="ad-signup-cpass"
                      type={showSignupPass ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errors.confirmPassword) {
                          setErrors((p) => ({ ...p, confirmPassword: '' }));
                        }
                      }}
                      placeholder="Repeat password"
                    />
                  </div>
                  {errors.confirmPassword && (
                    <span className="ad-auth-err">{errors.confirmPassword}</span>
                  )}
                </div>
              </div>

              <div className="ad-auth-meta-row">
                <label className="ad-auth-check" htmlFor="ad-signup-remember">
                  <input
                    id="ad-signup-remember"
                    name="rememberMe"
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => handleRememberMeChange(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>
              </div>

              <button
                type="submit"
                className="ad-auth-submit"
                disabled={submitting}
              >
                <span>
                  {submitting
                    ? isSuper
                      ? 'Creating Portal Account...'
                      : 'Sending Verification OTP...'
                    : 'Create Account'}
                </span>
                <ArrowRight size={16} />
              </button>
            </form>

            <div className="ad-auth-switch-footer">
              <span>Already have portal credentials?</span>
              <button
                type="button"
                className="ad-auth-link-btn"
                onClick={() => switchMode('login')}
              >
                Back to Admin Login
              </button>
            </div>
          </>
        )}
      </>
    );
  };

  return (
    <div className="ad-auth-shell">
      <motion.div
        className="ad-auth-card"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* LEFT COLUMN: Full-Height White Canvas with Dark Forest Green Portal Branding */}
        <aside className="ad-auth-left">
          <button
            type="button"
            className="ad-auth-back"
            onClick={onBackToStore}
            aria-label="Back to store"
          >
            <ArrowLeft size={17} />
          </button>

          <div className="ad-auth-left__center">
            <div className="ad-auth-brand">
              <BrandLogo variant="dark" size="md" as="div" wave="hover" />
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: Full-Height White Canvas Form Side */}
        <section className="ad-auth-right" aria-label="Admin Portal Authentication">
          <div className="ad-auth-form-container">{renderRightContent()}</div>
        </section>
      </motion.div>
    </div>
  );
}
