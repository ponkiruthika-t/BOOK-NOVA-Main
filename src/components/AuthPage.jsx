import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo/BrandLogo';
import { LoginForm } from './auth/LoginForm';
import { SignUpForm } from './auth/SignUpForm';
import {
  getRememberPreference,
  setRememberPreference,
  getRememberedEmail,
  setRememberedEmail,
} from '../services/tokenStorage';
import '../styles/AuthPage.css';

const BOOK_EASE = [0.22, 1, 0.36, 1];
const FLIP_EASE = [0.36, 0.06, 0.22, 1];

/**
 * Computes closed-book scaling so the closed cover slides cleanly onto a white canvas
 * with realistic hardcover proportions and expands seamlessly to 100vw x 100dvh.
 */
function getClosedBookMetrics(viewportW, viewportH, mobile) {
  const safeW = Math.max(viewportW || 1280, 320);
  const safeH = Math.max(viewportH || 760, 480);

  if (mobile) {
    const targetW = Math.min(safeW * 0.82, 340);
    const targetH = Math.min(safeH * 0.68, 470);
    const scaleX = targetW / safeW;
    const scaleY = targetH / safeH;
    const baseLogoScale = Math.min(scaleX, scaleY, 0.72);
    return {
      scaleX,
      scaleY,
      closedX: 0,
      slideStartX: Math.round(safeW * 0.78),
      slideExitX: Math.round(safeW * 0.85),
      logoCompX: baseLogoScale / Math.max(scaleX, 0.01),
      logoCompY: baseLogoScale / Math.max(scaleY, 0.01),
    };
  }

  const maxH = safeH * 0.78;
  const maxW = Math.min(430, safeW * 0.44);
  const targetH = Math.min(600, maxH, maxW * 1.38);
  const targetW = Math.min(maxW, targetH / 1.34);
  const halfPageW = safeW * 0.5;
  const scaleX = targetW / halfPageW;
  const scaleY = targetH / safeH;
  const baseLogoScale = 0.84;

  return {
    scaleX,
    scaleY,
    // Center the closed right-half cover dead-center on the white stage
    closedX: -(halfPageW * scaleX) / 2,
    slideStartX: Math.round(safeW * 0.62),
    slideExitX: Math.round(safeW * 0.72),
    logoCompX: baseLogoScale / Math.max(scaleX, 0.01),
    logoCompY: baseLogoScale / Math.max(scaleY, 0.01),
  };
}

/**
 * Full-Viewport 3D Open-Book Authentication Experience
 * Matches the Forest Green (#173226) + Warm Ivory (#FAF7F0) + Champagne Gold (#C5A267) site theme:
 * - Closed hardcover book slides cleanly from the right onto a bright white canvas (#ffffff).
 * - Front cover hinges physically open (0deg -> -180deg) directly over the ivory right book page &
 *   stacked fore-edges, immediately showing inner pages as it expands to 100vw x 100dvh.
 * - Left page displays strictly the circular Back arrow icon and centered BOOKNOVA emblem & name.
 * - Clicking anywhere on Left Page (or sliding from left) folds both pages together and navigates back.
 * - Right page hosts LoginForm & SignUpForm with realistic zero-jerk 3D spine-hinged page flips.
 */
export function AuthPage({
  mode = 'login',
  notice = '',
  onSuccess,
  onCancel,
  onOpenAdminLogin,
}) {
  const routerNavigate = useNavigate();
  const initialMode = mode === 'signup' || mode === 'signin' ? 'signup' : 'login';
  const handleOpenAdminPortal = () => {
    if (onOpenAdminLogin) {
      onOpenAdminLogin();
    } else {
      routerNavigate('/admin/login');
    }
  };

  const [rightMode, setRightMode] = useState(initialMode);
  const [sharedEmail, setSharedEmail] = useState(() => getRememberedEmail());
  const [rememberMe, setRememberMe] = useState(
    () => getRememberPreference() || Boolean(getRememberedEmail())
  );
  // 'closed' | 'opening' | 'open' | 'closing' | 'exiting-left'

  const handleRememberMeChange = (next) => {
    const enabled = Boolean(next);
    setRememberMe(enabled);
    setRememberPreference(enabled);
    if (!enabled) {
      setRememberedEmail('', false);
    }
  };
  const [bookStage, setBookStage] = useState('closed');
  const [flipDir, setFlipDir] = useState(null); // null | 'forward' | 'backward'
  const [welcomeName, setWelcomeName] = useState('');

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 760,
    mobile:
      typeof window !== 'undefined'
        ? window.matchMedia('(max-width: 767.98px)').matches
        : false,
  }));

  const isMobile = viewport.mobile;
  const closedMetrics = getClosedBookMetrics(viewport.w, viewport.h, isMobile);

  const timersRef = useRef([]);
  const swipeRef = useRef({ active: false, startX: 0, startY: 0, dx: 0 });
  const closingLockRef = useRef(false);
  const exitTargetRef = useRef({ type: 'cancel', user: null });

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 767.98px)');
    const syncViewport = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        mobile: mq.matches,
      });
    };
    syncViewport();

    window.addEventListener('resize', syncViewport);
    if (mq.addEventListener) {
      mq.addEventListener('change', syncViewport);
    } else {
      mq.addListener(syncViewport);
    }

    return () => {
      window.removeEventListener('resize', syncViewport);
      if (mq.removeEventListener) {
        mq.removeEventListener('change', syncViewport);
      } else {
        mq.removeListener(syncViewport);
      }
    };
  }, []);

  const triggerOpenBook = () => {
    if (bookStage !== 'closed') return;
    clearTimers();
    setBookStage('opening');
    const openDurationMs = isMobile ? 980 : 1080;
    const tDone = window.setTimeout(() => {
      setBookStage('open');
    }, openDurationMs);
    timersRef.current.push(tDone);
  };

  // Slide closed green book in from the right across white blank canvas, then unfold full screen
  useEffect(() => {
    const autoOpen = window.setTimeout(() => {
      triggerOpenBook();
    }, 820);
    timersRef.current.push(autoOpen);
    return () => clearTimers();
  }, []);

  // Close book cleanly -> slide closed cover to the left & vanish -> navigate back/landing
  const startCloseAndSlideLeft = (exitTarget) => {
    if (closingLockRef.current || flipDir || bookStage === 'closed') return;
    closingLockRef.current = true;
    clearTimers();
    exitTargetRef.current = exitTarget;
    setBookStage('closing');

    const foldMs = isMobile ? 660 : 760;
    const slideMs = isMobile ? 460 : 500;

    const tSlide = window.setTimeout(() => {
      setBookStage('exiting-left');
      const tDone = window.setTimeout(() => {
        if (exitTargetRef.current?.type === 'success') {
          onSuccess?.(exitTargetRef.current.user);
        } else {
          onCancel?.();
        }
      }, slideMs);
      timersRef.current.push(tDone);
    }, foldMs);

    timersRef.current.push(tSlide);
  };

  const triggerCloseBookAndExit = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (welcomeName) return;
    startCloseAndSlideLeft({ type: 'cancel', user: null });
  };

  // Left-page click handler: ignore clicks inside forms/inputs, close & slide left on tap
  const handleLeftPageClick = (e) => {
    if (e.target.closest('form, input, textarea, select')) return;
    triggerCloseBookAndExit(e);
  };

  // Mobile left-margin tap handler on the open single page
  const handleMobilePageClick = (e) => {
    if (flipDir || bookStage !== 'open' || welcomeName) return;
    if (e.target.closest('form, input, textarea, select, button, a, label')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left <= Math.max(48, rect.width * 0.28)) {
      triggerCloseBookAndExit(e);
    }
  };

  // Touch / pointer slide from left triggers smooth book close
  const handleStageTouchStart = (e) => {
    if (bookStage !== 'open' || flipDir || welcomeName) return;
    if (e.target.closest('form, input, textarea, select, button, a, label')) return;
    if (e.touches.length === 1 && e.touches[0].clientX <= window.innerWidth * 0.45) {
      swipeRef.current = {
        active: true,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        dx: 0,
      };
    }
  };

  const handleStageTouchMove = (e) => {
    if (!swipeRef.current.active || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - swipeRef.current.startX;
    const dy = Math.abs(e.touches[0].clientY - swipeRef.current.startY);
    if (dy > 45 && dx < 24) {
      swipeRef.current.active = false;
      return;
    }
    if (dx > 0) swipeRef.current.dx = dx;
  };

  const handleStageTouchEnd = () => {
    if (!swipeRef.current.active) return;
    const triggered = swipeRef.current.dx >= 56;
    swipeRef.current.active = false;
    if (triggered) {
      triggerCloseBookAndExit();
    }
  };

  // Physical spine-hinged forward turn: Login -> Sign Up
  const handleFlipToSignup = () => {
    if (flipDir || rightMode === 'signup' || welcomeName || bookStage !== 'open') {
      return;
    }
    setRightMode('signup');
    setFlipDir('forward');
  };

  // Reverse physical spine-hinged turn: Sign Up -> Login
  const handleFlipToLogin = () => {
    if (flipDir || rightMode === 'login' || welcomeName || bookStage !== 'open') {
      return;
    }
    if (isMobile) {
      setFlipDir('backward');
      setRightMode('login');
      return;
    }
    setFlipDir('backward');
  };

  const handleLeafTurnComplete = () => {
    if (flipDir === 'backward') {
      // Batch mode swap + unmount in exact final rAF commit frame -> zero jump
      setRightMode('login');
      setFlipDir(null);
    } else if (flipDir === 'forward') {
      setFlipDir(null);
    }
  };

  const handleAuthenticated = (user) => {
    if (!user) return;
    clearTimers();
    setWelcomeName(user.name || 'Reader');
    const tClose = window.setTimeout(() => {
      startCloseAndSlideLeft({ type: 'success', user });
    }, 480);
    timersRef.current.push(tClose);
  };

  const isClosed = bookStage === 'closed';
  const isClosing = bookStage === 'closing';
  const isExitingLeft = bookStage === 'exiting-left';
  const isFoldingClosedOrExiting = isClosing || isExitingLeft;
  const isOpening = bookStage === 'opening';
  const isFlatOpen = bookStage === 'open' && !flipDir;

  const lidBrandVars = {
    '--lid-comp-x': closedMetrics.logoCompX,
    '--lid-comp-y': closedMetrics.logoCompY,
  };

  return (
    <section
      className="bn-refbook-stage"
      aria-label="BOOKNOVA authentication open book"
      onTouchStart={handleStageTouchStart}
      onTouchMove={handleStageTouchMove}
      onTouchEnd={handleStageTouchEnd}
    >
      {isMobile ? (
        /* =================== MOBILE FULL-VIEWPORT BOOK (< 768px) =================== */
        <div className="bn-refbook-mobile">
          <motion.div
            className={`bn-refbook-mobile__book ${
              isFlatOpen ? 'is-flat-open' : ''
            }`}
            initial={{
              x: closedMetrics.slideStartX,
              scaleX: closedMetrics.scaleX,
              scaleY: closedMetrics.scaleY,
              opacity: 1,
            }}
            animate={
              isClosed
                ? {
                    x: 0,
                    scaleX: closedMetrics.scaleX,
                    scaleY: closedMetrics.scaleY,
                    opacity: 1,
                  }
                : isClosing
                  ? {
                      x: 0,
                      scaleX: closedMetrics.scaleX,
                      scaleY: closedMetrics.scaleY,
                      opacity: 1,
                    }
                  : isExitingLeft
                    ? {
                        x: -closedMetrics.slideExitX,
                        scaleX: closedMetrics.scaleX,
                        scaleY: closedMetrics.scaleY,
                        opacity: 0,
                      }
                    : {
                        x: 0,
                        scaleX: 1,
                        scaleY: 1,
                        opacity: 1,
                      }
            }
            transition={{
              duration: isExitingLeft ? 0.45 : isClosing ? 0.65 : isOpening ? 0.96 : 0.7,
              ease: BOOK_EASE,
            }}
          >
            {/* Mobile Ivory Single Page Underneath (Immediately revealed when front cover lifts!) */}
            <div
              className={`bn-refbook-mobile__board ${
                isExitingLeft ? 'is-hidden-under-lid' : ''
              }`}
            >
              <div
                className="bn-refbook-mobile__page"
                onClick={handleMobilePageClick}
              >
                {/* Top bar inside mobile book page: circular back icon + clickable logo to close */}
                <div
                  className="bn-refbook-mobile__topbar"
                  onClick={triggerCloseBookAndExit}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') triggerCloseBookAndExit(e);
                  }}
                  aria-label="Close book and return to bookstore"
                >
                  <span className="bn-refbook-back-dot" aria-hidden="true">
                    <ArrowLeft size={15} strokeWidth={1.9} />
                  </span>
                  <div className="bn-refbook-mobile__brand">
                    <BrandLogo size="sm" onClick={(e) => e.preventDefault()} />
                  </div>
                  <button
                    type="button"
                    className="bn-refbook-admin-top-link"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAdminPortal();
                    }}
                  >
                    Join as a Vendor
                    <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>

                <div className="bn-refbook-mobile__body">
                  {notice && <p className="bn-refbook__inline-notice">{notice}</p>}

                  <AnimatePresence
                    mode="wait"
                    initial={false}
                    onExitComplete={() => setFlipDir(null)}
                  >
                    {welcomeName ? (
                      <motion.div
                        key="mobile-welcome"
                        className="bn-book-welcome"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4, ease: BOOK_EASE }}
                      >
                        <div className="bn-book-welcome__badge">
                          <Check size={28} strokeWidth={2.2} />
                        </div>
                        <h2 className="bn-book-welcome__title">
                          Welcome, {welcomeName}
                        </h2>
                        <p className="bn-book-welcome__sub">
                          Your personal library folio is ready. Opening BOOKNOVA...
                        </p>
                      </motion.div>
                    ) : rightMode === 'login' ? (
                      <motion.div
                        key="mobile-login"
                        className="bn-refbook-mobile__sheet"
                        initial={{
                          opacity: 0,
                          rotateY: flipDir === 'backward' ? -62 : 24,
                        }}
                        animate={{ opacity: 1, rotateY: 0 }}
                        exit={{ opacity: 0, rotateY: 62 }}
                        transition={{ duration: 0.45, ease: FLIP_EASE }}
                      >
                        <LoginForm
                          email={sharedEmail}
                          onChangeEmail={setSharedEmail}
                          rememberMe={rememberMe}
                          onChangeRememberMe={handleRememberMeChange}
                          onSuccess={handleAuthenticated}
                          onFlipToSignup={handleFlipToSignup}
                          interactive={!flipDir && bookStage === 'open'}
                          idPrefix="mobile-login"
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="mobile-signup"
                        className="bn-refbook-mobile__sheet"
                        initial={{
                          opacity: 0,
                          rotateY: flipDir === 'forward' ? 62 : 24,
                        }}
                        animate={{ opacity: 1, rotateY: 0 }}
                        exit={{ opacity: 0, rotateY: -62 }}
                        transition={{ duration: 0.45, ease: FLIP_EASE }}
                      >
                        <SignUpForm
                          email={sharedEmail}
                          onChangeEmail={setSharedEmail}
                          rememberMe={rememberMe}
                          onChangeRememberMe={handleRememberMeChange}
                          onSuccess={handleAuthenticated}
                          onFlipToLogin={handleFlipToLogin}
                          interactive={!flipDir && bookStage === 'open'}
                          idPrefix="mobile-signup"
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Hinged Forest Green Hardcover Front Lid (Opens on enter & Closes before sliding left!) */}
            {(isClosed || isOpening || isFoldingClosedOrExiting) && (
              <motion.div
                key={isFoldingClosedOrExiting ? 'mobile-lid-close' : 'mobile-lid-open'}
                className={`bn-refbook-mobile__lid ${
                  isClosed ? 'is-closed' : isClosing ? 'is-closing' : 'is-opening'
                }`}
                style={lidBrandVars}
                initial={
                  isFoldingClosedOrExiting
                    ? { rotateY: -158, opacity: 0 }
                    : { rotateY: 0, opacity: 1 }
                }
                animate={
                  isClosed
                    ? { rotateY: 0, opacity: 1 }
                    : isFoldingClosedOrExiting
                      ? { rotateY: 0, opacity: 1 }
                      : { rotateY: -158, opacity: [1, 1, 0.88, 0] }
                }
                transition={
                  isFoldingClosedOrExiting
                    ? {
                        duration: 0.65,
                        ease: BOOK_EASE,
                        opacity: { duration: 0.65, times: [0, 0.25, 0.45, 1] },
                      }
                    : {
                        duration: 0.96,
                        ease: BOOK_EASE,
                        opacity: { duration: 0.96, times: [0, 0.56, 0.82, 1] },
                      }
                }
                onClick={isClosed ? triggerOpenBook : undefined}
                role={isClosed ? 'button' : undefined}
                tabIndex={isClosed ? 0 : -1}
                aria-label={isClosed ? 'Open BOOKNOVA authentication book' : undefined}
                onKeyDown={
                  isClosed
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerOpenBook();
                        }
                      }
                    : undefined
                }
              >
                {/* Outer Green Front Cover */}
                <div className="bn-refbook__lid-front">
                  <div className="bn-refbook__closed-spine-rib" aria-hidden="true" />
                  <div className="bn-refbook__closed-gold-border">
                    <div className="bn-refbook__closed-brand">
                      <BrandLogo
                        variant="light"
                        size="md"
                        onClick={(e) => e.preventDefault()}
                      />
                    </div>
                  </div>
                </div>

                {/* Ivory Inside Endpaper revealed as cover swings past -90deg */}
                <div className="bn-refbook-mobile__lid-back" aria-hidden="true" />
              </motion.div>
            )}
          </motion.div>
        </div>
      ) : (
        /* =================== DESKTOP & TABLET FULL-SCREEN OPEN BOOK (>= 768px) =================== */
        <div className={`bn-refbook-viewport is-${bookStage}`}>
          {/* Unified 3D Hardcover + Pages Assembly: Slides in from right -> Opens -> Closes & Slides left to vanish */}
          <motion.div
            className={`bn-refbook ${isClosed ? 'is-closed' : ''} ${
              isOpening ? 'is-opening' : ''
            } ${isClosing ? 'is-closing' : ''} ${
              isExitingLeft ? 'is-exiting-left' : ''
            } ${isFlatOpen ? 'is-flat-open' : ''}`}
            initial={{
              x: closedMetrics.slideStartX,
              scaleX: closedMetrics.scaleX,
              scaleY: closedMetrics.scaleY,
              opacity: 1,
            }}
            animate={
              isClosed
                ? {
                    x: closedMetrics.closedX,
                    scaleX: closedMetrics.scaleX,
                    scaleY: closedMetrics.scaleY,
                    opacity: 1,
                  }
                : isClosing
                  ? {
                      x: closedMetrics.closedX,
                      scaleX: closedMetrics.scaleX,
                      scaleY: closedMetrics.scaleY,
                      opacity: 1,
                    }
                  : isExitingLeft
                    ? {
                        x: -closedMetrics.slideExitX,
                        scaleX: closedMetrics.scaleX,
                        scaleY: closedMetrics.scaleY,
                        opacity: [1, 1, 0],
                      }
                    : {
                        x: 0,
                        scaleX: 1,
                        scaleY: 1,
                        opacity: 1,
                      }
            }
            transition={
              isExitingLeft
                ? {
                    duration: 0.48,
                    ease: [0.4, 0, 0.2, 1],
                    opacity: { duration: 0.48, times: [0, 0.35, 1] },
                  }
                : {
                    duration: isClosing ? 0.74 : isOpening ? 1.06 : 0.72,
                    ease: BOOK_EASE,
                  }
            }
          >
            {/* Central Spine Shadow & Caps (Appear only when settled open) */}
            {bookStage === 'open' && (
              <>
                <span
                  className="bn-refbook__spine-cap bn-refbook__spine-cap--top"
                  aria-hidden="true"
                />
                <span
                  className="bn-refbook__spine-cap bn-refbook__spine-cap--bottom"
                  aria-hidden="true"
                />
              </>
            )}

            <motion.div
              className="bn-refbook__spine-gutter"
              aria-hidden="true"
              initial={false}
              animate={{
                opacity: isClosed || isExitingLeft ? 0 : isClosing ? 0.3 : 1,
              }}
              transition={{
                duration: isOpening ? 0.45 : 0.35,
                delay: isOpening ? 0.5 : 0,
              }}
            />

            {/* LEFT HALF (Shown once front lid finishes unfolding; clicking closes & slides book left!) */}
            <div
              className={`bn-refbook__half bn-refbook__half--left ${
                bookStage === 'open' || bookStage === 'opening'
                  ? bookStage === 'open'
                    ? 'is-visible'
                    : 'is-hidden-under-lid'
                  : 'is-hidden-under-lid'
              }`}
              onClick={
                bookStage === 'open' || bookStage === 'opening'
                  ? handleLeftPageClick
                  : undefined
              }
              role={bookStage === 'open' ? 'button' : undefined}
              tabIndex={bookStage === 'open' ? 0 : -1}
              aria-label="Close BOOKNOVA book and return to previous page"
              onKeyDown={
                bookStage === 'open'
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        handleLeftPageClick(e);
                      }
                    }
                  : undefined
              }
            >
              <div className="bn-refbook__edge-stack bn-refbook__edge-stack--left" />
              <div className="bn-refbook__page bn-refbook__page--left">
                <button
                  type="button"
                  className="bn-refbook-back-dot"
                  onClick={triggerCloseBookAndExit}
                  aria-label="Close book and go back"
                >
                  <ArrowLeft size={16} strokeWidth={1.85} />
                </button>

                <div className="bn-refbook__left-brand">
                  <BrandLogo
                    variant="dark"
                    size="md"
                    onClick={(e) => e.preventDefault()}
                  />
                </div>
              </div>
            </div>

            {/* RIGHT HALF (Present under the hinged front lid; hidden once cover shuts completely in exiting-left) */}
            <div
              className={`bn-refbook__half bn-refbook__half--right ${
                isExitingLeft ? 'is-hidden-under-lid' : ''
              }`}
            >
              <div className="bn-refbook__edge-stack bn-refbook__edge-stack--right" />
              <div className="bn-refbook__page bn-refbook__page--right">
                <button
                  type="button"
                  className="bn-refbook-admin-top-link"
                  onClick={handleOpenAdminPortal}
                  tabIndex={bookStage === 'open' && !flipDir ? 0 : -1}
                >
                  Join as a Vendor
                  <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                </button>
                <div className="bn-refbook__right-scroll">
                  <div className="bn-refbook__right-inner">
                    {notice && (
                      <p className="bn-refbook__inline-notice">{notice}</p>
                    )}

                    {welcomeName ? (
                      <motion.div
                        className="bn-book-welcome"
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.45, ease: BOOK_EASE }}
                      >
                        <div className="bn-book-welcome__badge">
                          <Check size={28} strokeWidth={2.2} />
                        </div>
                        <h2 className="bn-book-welcome__title">
                          Welcome, {welcomeName}
                        </h2>
                        <p className="bn-book-welcome__sub">
                          Your personal library folio is ready. Opening BOOKNOVA...
                        </p>
                      </motion.div>
                    ) : rightMode === 'signup' ? (
                      <SignUpForm
                        email={sharedEmail}
                        onChangeEmail={setSharedEmail}
                        rememberMe={rememberMe}
                        onChangeRememberMe={handleRememberMeChange}
                        onSuccess={handleAuthenticated}
                        onFlipToLogin={handleFlipToLogin}
                        interactive={!flipDir && bookStage === 'open'}
                        idPrefix="desktop-signup"
                      />
                    ) : (
                      <LoginForm
                        email={sharedEmail}
                        onChangeEmail={setSharedEmail}
                        rememberMe={rememberMe}
                        onChangeRememberMe={handleRememberMeChange}
                        onSuccess={handleAuthenticated}
                        onFlipToSignup={handleFlipToSignup}
                        interactive={!flipDir && bookStage === 'open'}
                        idPrefix="desktop-login"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* HINGED HARDCOVER FRONT LID (Rotates 0 -> -180 on open, and -180 -> 0 to close before sliding left!) */}
            {(isClosed || isOpening || isFoldingClosedOrExiting) && (
              <motion.div
                key={isFoldingClosedOrExiting ? 'lid-close' : 'lid-open'}
                className={`bn-refbook__front-lid ${
                  isClosed
                    ? 'is-closed'
                    : isFoldingClosedOrExiting
                      ? 'is-closing'
                      : 'is-opening'
                }`}
                style={lidBrandVars}
                initial={
                  isFoldingClosedOrExiting ? { rotateY: -180 } : { rotateY: 0 }
                }
                animate={
                  isClosed
                    ? { rotateY: 0 }
                    : isFoldingClosedOrExiting
                      ? { rotateY: 0 }
                      : { rotateY: -180 }
                }
                transition={{
                  duration: isFoldingClosedOrExiting ? 0.74 : 1.05,
                  ease: BOOK_EASE,
                }}
                onClick={isClosed ? triggerOpenBook : undefined}
                role={isClosed ? 'button' : undefined}
                tabIndex={isClosed ? 0 : -1}
                aria-label={isClosed ? 'Open BOOKNOVA book' : undefined}
                onKeyDown={
                  isClosed
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerOpenBook();
                        }
                      }
                    : undefined
                }
              >
                {/* FRONT FACE (0deg to -90deg): Closed Deep Forest Green Cover + Gold Trim + BOOKNOVA */}
                <div className="bn-refbook__lid-face bn-refbook__lid-front">
                  <div className="bn-refbook__closed-spine-rib" aria-hidden="true" />
                  <div className="bn-refbook__closed-gold-border">
                    <div className="bn-refbook__closed-brand">
                      <BrandLogo
                        variant="light"
                        size="md"
                        onClick={(e) => e.preventDefault()}
                      />
                    </div>
                  </div>
                </div>

                {/* BACK FACE (-90deg to -180deg): Left Ivory Page + Stacked Edges + Green Board Rim */}
                <div
                  className="bn-refbook__lid-face bn-refbook__lid-back"
                  onClick={isOpening ? handleLeftPageClick : undefined}
                >
                  <div className="bn-refbook__edge-stack bn-refbook__edge-stack--left" />
                  <div className="bn-refbook__page bn-refbook__page--left">
                    <span className="bn-refbook-back-dot bn-refbook-back-dot--ghost" aria-hidden="true">
                      <ArrowLeft size={16} strokeWidth={1.85} />
                    </span>
                    <div className="bn-refbook__left-brand">
                      <BrandLogo
                        variant="dark"
                        size="md"
                        onClick={(e) => e.preventDefault()}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* DEDICATED 3D PAGE-TURNING LAYER (Mounted strictly during Login <-> Sign Up flip -> ZERO static shift!) */}
            {flipDir && !isClosing && (
              <div className="bn-refbook__turn-layer" aria-hidden="true">
                {/* Sweeping dynamic drop shadow cast onto underlying pages */}
                <motion.div
                  className="bn-refbook__turn-shadow"
                  initial={{
                    opacity: 0,
                    x: flipDir === 'forward' ? '26%' : '-26%',
                  }}
                  animate={{
                    opacity: [0, 0.24, 0.28, 0],
                    x:
                      flipDir === 'forward'
                        ? ['26%', '0%', '-30%']
                        : ['-26%', '0%', '30%'],
                  }}
                  transition={{ duration: 0.95, ease: FLIP_EASE }}
                />

                {/* Hinged Double-Sided Page Leaf rotating around Center Spine (50%) */}
                <motion.div
                  key={`leaf-${flipDir}`}
                  className="bn-refbook__turn-leaf"
                  initial={{
                    rotateY: flipDir === 'forward' ? 0 : -180,
                  }}
                  animate={{
                    rotateY: flipDir === 'forward' ? -180 : 0,
                  }}
                  transition={{ duration: 0.95, ease: FLIP_EASE }}
                  onAnimationComplete={handleLeafTurnComplete}
                >
                  {/* FRONT FACE (Visible 0deg -> -90deg): Static Login Page */}
                  <div className="bn-refbook__turn-face bn-refbook__turn-face--front">
                    <div className="bn-refbook__page bn-refbook__page--right bn-refbook__page--leaf">
                      <span
                        className="bn-refbook-admin-top-link is-ghost"
                        aria-hidden="true"
                      >
                        Join as a Vendor
                        <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div className="bn-refbook__right-scroll">
                        <div className="bn-refbook__right-inner">
                          <LoginForm
                            email={sharedEmail}
                            rememberMe={rememberMe}
                            interactive={false}
                            idPrefix="leaf-front"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BACK FACE (Visible -90deg -> -180deg): Static Left Branding Page */}
                  <div className="bn-refbook__turn-face bn-refbook__turn-face--back">
                    <div className="bn-refbook__page bn-refbook__page--left bn-refbook__page--leaf">
                      <span className="bn-refbook-back-dot bn-refbook-back-dot--ghost">
                        <ArrowLeft size={16} strokeWidth={1.85} />
                      </span>
                      <div className="bn-refbook__left-brand">
                        <BrandLogo
                          variant="dark"
                          size="md"
                          onClick={(e) => e.preventDefault()}
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </section>
  );
}
