import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Bot, Cloud, X } from 'lucide-react';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';
import { SuperAdminApp, PortalAuthScreen } from './components/admin/SuperAdminApp';
import { VendorDashboardApp } from './components/admin/vendor/VendorDashboardApp';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { BookCorner } from './components/BookCorner';
import { Categories } from './components/Categories';
import { NewArrivals } from './components/NewArrivals';
import { Features } from './components/Features';
import { Footer } from './components/Footer';
import { ExplorePage } from './components/ExplorePage';
import { BookDetailPage } from './components/BookDetailPage';
import { ReaderPage } from './components/ReaderPage';
import { CheckoutPage } from './components/CheckoutPage';
import { OrdersPage } from './components/OrdersPage';
import { LibraryPage } from './components/LibraryPage';
import { AuthPage } from './components/AuthPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { BagDrawer } from './components/BagDrawer';
import { SearchModal } from './components/SearchModal';
import { BookNovaAI } from './components/BookNovaAI';
import { SplashScreen } from './components/SplashScreen';
import { OrderConfirmedModal } from './components/checkout/OrderConfirmedModal';
import { BOOKS } from './data/books';
import {
  hydrateJwtSession,
  logoutWithJwt,
  exchangeGoogleOAuthCode,
} from './services/authApi';
import {
  getAccessToken,
  getStoredUser,
  clearAuthSession,
  hasMockAuthSession,
  hasAuthenticatedSession,
} from './services/tokenStorage';
import {
  fetchCart,
  addCartItem,
  updateCartItemQty,
  fetchMyOrders,
  cancelPhysicalOrder,
  requestOrderRefund,
  fetchMyLibrary,
} from './services/storeApi';
import './App.css';

const PAGE_EASE = [0.22, 1, 0.36, 1];
const AUTH_VIEW_SET = new Set(['login', 'signin', 'signup']);
const ALLOWED_RETURN_VIEWS = new Set([
  'home',
  'explore',
  'detail',
  'reader',
  'checkout',
  'orders',
  'library',
  'downloads',
]);
const OAUTH_RETURN_STACK_KEY = 'booknova-auth-return-stack';
const OAUTH_PENDING_ACTION_KEY = 'booknova-auth-pending-action';

function stripAuthEntries(stack) {
  const cleaned = (stack || []).filter(
    (entry) => entry && ALLOWED_RETURN_VIEWS.has(entry.view) && !AUTH_VIEW_SET.has(entry.view)
  );
  return cleaned.length > 0 ? cleaned : [{ view: 'home', bookId: BOOKS[0].id }];
}

function readSavedReturnStack() {
  try {
    const raw = window.sessionStorage.getItem(OAUTH_RETURN_STACK_KEY);
    if (!raw) return [{ view: 'home', bookId: BOOKS[0].id }];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [{ view: 'home', bookId: BOOKS[0].id }];
    return stripAuthEntries(parsed);
  } catch {
    return [{ view: 'home', bookId: BOOKS[0].id }];
  }
}

function readSavedPendingAction() {
  try {
    const raw = window.sessionStorage.getItem(OAUTH_PENDING_ACTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.type || !parsed?.bookId) return null;
    const book = BOOKS.find((b) => b.id === parsed.bookId);
    if (!book) return null;
    return {
      type: parsed.type,
      book,
      chapterIndex: parsed.chapterIndex ?? 0,
      pageNumber: parsed.pageNumber ?? null,
    };
  } catch {
    return null;
  }
}

function clearSavedAuthReturnState() {
  try {
    window.sessionStorage.removeItem(OAUTH_RETURN_STACK_KEY);
    window.sessionStorage.removeItem(OAUTH_PENDING_ACTION_KEY);
  } catch {
    // Ignore storage limits
  }
}

function BookNovaStorefront() {
  const routerNavigate = useNavigate();
  const { publishedStorefrontBooks, siteContent } = useMarketplace();
  const activeCatalog =
    publishedStorefrontBooks.length > 0 ? publishedStorefrontBooks : BOOKS;
  const [historyStack, setHistoryStack] = useState([
    { view: 'home', bookId: BOOKS[0].id },
  ]);
  const [forwardStack, setForwardStack] = useState([]);
  const historyRef = useRef(historyStack);
  const forwardRef = useRef(forwardStack);
  historyRef.current = historyStack;
  forwardRef.current = forwardStack;

  const [navDirection, setNavDirection] = useState('forward'); // 'forward' | 'back'
  const currentEntry = historyStack[historyStack.length - 1];
  const currentView = currentEntry.view;
  const isAuthView =
    currentView === 'login' ||
    currentView === 'signin' ||
    currentView === 'signup';
  const isStandaloneView = isAuthView || currentView === 'reader';
  const readerBook =
    activeCatalog.find((b) => b.id === currentEntry.bookId) || activeCatalog[0];
  const canGoBack = historyStack.length > 1;
  const canGoForward = forwardStack.length > 0 || currentView === 'home';

  const [authNotice, setAuthNotice] = useState('');
  const [pendingAction, setPendingAction] = useState(null);

  const [user, setUser] = useState(() => {
    const saved = getStoredUser();
    return hasAuthenticatedSession(saved) ? saved : null;
  });

  const [bagItems, setBagItems] = useState([]);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [libraryBooks, setLibraryBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [recentOrderId, setRecentOrderId] = useState(null);
  const [trackedOrderId, setTrackedOrderId] = useState(null);
  const [confirmedOrderPopup, setConfirmedOrderPopup] = useState(null);
  const [checkoutDraft, setCheckoutDraft] = useState(null);
  const [promoOffer, setPromoOffer] = useState({ code: '', discount: 0 });
  const ordersCount = orders.length;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('bag');
  const [searchOpen, setSearchOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPopupDismissed, setAiPopupDismissed] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return !params.get('google_code') && !params.get('google_auth_error');
  });
  const [heroReady, setHeroReady] = useState(() => !showSplash);

  // Real-time bidirectional physical page slide state (left -> right back, right -> left forward)
  const [slideOffset, setSlideOffset] = useState(0);
  const swipeRef = useRef({ active: false, dir: null, startX: 0, startY: 0, dx: 0 });
  const wheelBackRef = useRef({ accumX: 0, timer: null, lock: false });

  // Always start at top (Hero landing) with manual scroll restoration
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [routerNavigate]);

  // Prevent background scrolling while opening SplashScreen, then ensure top of landing view
  useEffect(() => {
    if (!showSplash) return undefined;
    window.scrollTo({ top: 0, behavior: 'auto' });
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
  }, [showSplash]);

  // Fix entire storefront theme to the first green Sage & Ivory theme
  const theme = 'ivory';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('booknova-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Persist the active non-auth page stack & pending action so even OAuth redirects return to the same page
  useEffect(() => {
    try {
      const returnStack = stripAuthEntries(historyStack);
      window.sessionStorage.setItem(OAUTH_RETURN_STACK_KEY, JSON.stringify(returnStack));
    } catch {
      // Ignore storage limits
    }
  }, [historyStack]);

  useEffect(() => {
    try {
      if (pendingAction?.book?.id) {
        window.sessionStorage.setItem(
          OAUTH_PENDING_ACTION_KEY,
          JSON.stringify({
            type: pendingAction.type,
            bookId: pendingAction.book.id,
            chapterIndex: pendingAction.chapterIndex ?? 0,
            pageNumber: pendingAction.pageNumber ?? null,
          })
        );
      } else {
        window.sessionStorage.removeItem(OAUTH_PENDING_ACTION_KEY);
      }
    } catch {
      // Ignore storage limits
    }
  }, [pendingAction]);

  // Handle Google OAuth return callback or hydrate existing JWT session on startup
  useEffect(() => {
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const googleCode = params.get('google_code');
    const googleError = params.get('google_auth_error');

    if (googleCode || googleError) {
      params.delete('google_code');
      params.delete('google_auth_error');
      const restQuery = params.toString();
      const cleanedUrl = `${window.location.pathname}${restQuery ? `?${restQuery}` : ''}${window.location.hash}`;
      try {
        window.history.replaceState(window.history.state, '', cleanedUrl);
      } catch {
        // Ignore history restrictions
      }
    }

    if (googleError) {
      const originStack = readSavedReturnStack();
      const lastEntry = originStack[originStack.length - 1];
      setAuthNotice(googleError);
      setHistoryStack([
        ...originStack,
        { view: 'login', bookId: lastEntry?.bookId || BOOKS[0].id },
      ]);
      return () => {
        active = false;
      };
    }

    if (googleCode) {
      const originStack = readSavedReturnStack();
      const savedPending = readSavedPendingAction();
      clearSavedAuthReturnState();

      exchangeGoogleOAuthCode(googleCode)
        .then((session) => {
          if (!active) return;
          setUser(session.user);
          setAuthNotice('');
          setNavDirection('back');
          setHistoryStack(originStack);
          try {
            window.history.replaceState({ bnIdx: originStack.length - 1 }, '');
          } catch {
            // Ignore history API limits
          }

          if (savedPending) {
            if (savedPending.type === 'read') {
              const targetBook = savedPending.book || BOOKS[0];
              const readerStack = [
                ...originStack,
                {
                  view: 'reader',
                  bookId: targetBook.id,
                  chapterIndex: savedPending.chapterIndex ?? 0,
                  pageNumber: savedPending.pageNumber ?? null,
                },
              ];
              historyRef.current = readerStack;
              setHistoryStack(readerStack);
              try {
                window.history.replaceState({ bnIdx: readerStack.length - 1 }, '');
              } catch {
                // Ignore history API limits
              }
              setToastMessage(`Welcome ${session.user.name}! Opening “${targetBook.title}”.`);
            } else if (savedPending.type === 'bag') {
              setBagItems((prev) => [...prev, savedPending.book]);
              setToastMessage(
                `Welcome ${session.user.name}! “${savedPending.book.title}” added to your Bag.`
              );
            } else if (savedPending.type === 'wishlist') {
              setWishlistItems((prev) =>
                prev.some((b) => b.id === savedPending.book.id)
                  ? prev
                  : [...prev, savedPending.book]
              );
              setToastMessage(
                `Welcome ${session.user.name}! “${savedPending.book.title}” saved to Wishlist.`
              );
            }
            setPendingAction(null);
          } else {
            setToastMessage(`Welcome back, ${session.user.name}.`);
          }
        })
        .catch((err) => {
          if (!active) return;
          const lastEntry = originStack[originStack.length - 1];
          setAuthNotice(
            err?.response?.data?.detail ||
              err?.message ||
              'Unable to complete Google sign-in.'
          );
          setHistoryStack([
            ...originStack,
            { view: 'login', bookId: lastEntry?.bookId || BOOKS[0].id },
          ]);
        });

      return () => {
        active = false;
      };
    }

    hydrateJwtSession()
      .then((hydratedUser) => {
        if (active) setUser(hydratedUser);
      })
      .catch(() => {
        if (active) {
          clearAuthSession();
          setUser(null);
        }
      });

    return () => {
      active = false;
    };
  }, [routerNavigate]);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    window.clearTimeout(window.__bnToastTimer);
    window.__bnToastTimer = window.setTimeout(() => {
      setToastMessage('');
    }, 3000);
  }, [routerNavigate]);

  const hydrateStoreUserState = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const [cartData, ordersData, libraryData] = await Promise.all([
        fetchCart().catch(() => null),
        fetchMyOrders().catch(() => []),
        fetchMyLibrary().catch(() => []),
      ]);

      if (cartData?.items && Array.isArray(cartData.items)) {
        const expanded = [];
        cartData.items.forEach((entry) => {
          const slug = entry?.book?.slug || entry?.book?.id;
          const catalogBook = BOOKS.find((b) => b.id === slug) || entry.book;
          const qty = Math.max(1, Number(entry.quantity || 1));
          for (let i = 0; i < qty; i += 1) {
            if (catalogBook) expanded.push(catalogBook);
          }
        });
        setBagItems(expanded);
      }

      if (Array.isArray(ordersData)) {
        setOrders(ordersData);
      }

      if (Array.isArray(libraryData)) {
        setLibraryBooks(libraryData);
      }
    } catch {
      // Keep UI resilient if backend sync encounters transient network failure
    }
  }, [routerNavigate]);

  useEffect(() => {
    if (user && getAccessToken()) {
      hydrateStoreUserState();
    } else if (!user) {
      setBagItems([]);
      setOrders([]);
      setLibraryBooks([]);
      setRecentOrderId(null);
      setTrackedOrderId(null);
      setConfirmedOrderPopup(null);
    }
  }, [user, hydrateStoreUserState]);

  const hasAuthenticatedReaderSession = useCallback(() => {
    return hasAuthenticatedSession(user);
  }, [user]);

  const navigate = useCallback((view, sectionId, bookId, chapterIndex = 0, pageNumber = null) => {
    if (view === 'admin') {
      routerNavigate('/admin/login');
      return;
    }
    if (view === 'reader' && !hasAuthenticatedReaderSession()) {
      setAuthNotice('Please log in or create an account to read this book.');
      view = 'login';
    }
    if (!AUTH_VIEW_SET.has(view)) {
      setAuthNotice('');
    }
    setNavDirection('forward');
    const prev = historyRef.current;
    const top = prev[prev.length - 1];
    const nextBookId = bookId || top.bookId || BOOKS[0].id;
    if (
      !(
        top.view === view &&
        top.bookId === nextBookId &&
        (top.chapterIndex ?? 0) === chapterIndex &&
        (top.pageNumber ?? null) === pageNumber
      )
    ) {
      const nextStack = [
        ...prev,
        { view, bookId: nextBookId, chapterIndex, pageNumber },
      ];
      historyRef.current = nextStack;
      forwardRef.current = [];
      setHistoryStack(nextStack);
      setForwardStack([]);
      try {
        window.history.pushState({ bnIdx: nextStack.length - 1 }, '');
      } catch {
        // Ignore history API limits
      }
    }

    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [routerNavigate, hasAuthenticatedReaderSession]);

  const goBack = useCallback(() => {
    setAuthNotice('');
    const prev = historyRef.current;
    if (prev.length <= 1) return;
    const popped = prev[prev.length - 1];
    const nextHistory = prev.slice(0, -1);
    const nextForward = AUTH_VIEW_SET.has(popped.view)
      ? forwardRef.current
      : [...forwardRef.current, popped];
    historyRef.current = nextHistory;
    forwardRef.current = nextForward;
    setNavDirection('back');
    setHistoryStack(nextHistory);
    setForwardStack(nextForward);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [routerNavigate]);

  const goForward = useCallback(() => {
    setAuthNotice('');
    const fwd = forwardRef.current;
    if (fwd.length > 0) {
      const nextEntry = fwd[fwd.length - 1];
      const nextForward = fwd.slice(0, -1);
      const nextHistory = [...historyRef.current, nextEntry];
      historyRef.current = nextHistory;
      forwardRef.current = nextForward;
      setNavDirection('forward');
      setHistoryStack(nextHistory);
      setForwardStack(nextForward);
      try {
        window.history.pushState({ bnIdx: nextHistory.length - 1 }, '');
      } catch {
        // Ignore history API limits
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (historyRef.current[historyRef.current.length - 1]?.view === 'home') {
      navigate('explore');
    }
  }, [navigate]);

  // Support browser/trackpad swipe back via popstate
  useEffect(() => {
    try {
      window.history.replaceState({ bnIdx: 0 }, '');
    } catch {
      // Ignore history API limits
    }
    const handlePopState = () => {
      const prev = historyRef.current;
      if (prev.length <= 1) return;
      const popped = prev[prev.length - 1];
      const nextHistory = prev.slice(0, -1);
      const nextForward = AUTH_VIEW_SET.has(popped.view)
        ? forwardRef.current
        : [...forwardRef.current, popped];
      historyRef.current = nextHistory;
      forwardRef.current = nextForward;
      setNavDirection('back');
      setHistoryStack(nextHistory);
      setForwardStack(nextForward);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [routerNavigate]);

  // Global touch, mouse, and trackpad slide navigation:
  // - Slide Left -> Right: return to previous page
  // - Slide Right -> Left: navigate forward (next page / Explore)
  useEffect(() => {
    if ((!canGoBack && !canGoForward) || isStandaloneView) {
      swipeRef.current.active = false;
      window.clearTimeout(wheelBackRef.current.timer);
      wheelBackRef.current.accumX = 0;
      setSlideOffset(0);
      return undefined;
    }

    const isInteractive = (target) =>
      Boolean(
        target?.closest?.(
          'input, select, textarea, button, a, label, form, .bn-book3d, .bn-mobile-book, .bn-carousel__stage, .bn-shelf, .bn-order-modal'
        )
      );

    const startGesture = (clientX, clientY, target) => {
      if (isInteractive(target)) return;
      const edgeZone = Math.min(260, window.innerWidth * 0.45);
      if (canGoBack && clientX <= edgeZone) {
        swipeRef.current = {
          active: true,
          dir: 'back',
          startX: clientX,
          startY: clientY,
          dx: 0,
        };
      } else if (canGoForward && clientX >= window.innerWidth - edgeZone) {
        swipeRef.current = {
          active: true,
          dir: 'forward',
          startX: clientX,
          startY: clientY,
          dx: 0,
        };
      }
    };

    const moveGesture = (clientX, clientY) => {
      if (!swipeRef.current.active) return;
      const dx = clientX - swipeRef.current.startX;
      const dy = Math.abs(clientY - swipeRef.current.startY);
      if (dy > 60 && Math.abs(dx) < 28) {
        swipeRef.current.active = false;
        setSlideOffset(0);
        return;
      }

      if (swipeRef.current.dir === 'back' && dx > 0) {
        swipeRef.current.dx = dx;
        setSlideOffset(Math.min(130, dx * 0.65));
      } else if (swipeRef.current.dir === 'forward' && dx < 0) {
        swipeRef.current.dx = dx;
        setSlideOffset(-Math.min(130, Math.abs(dx) * 0.65));
      }
    };

    const endGesture = () => {
      if (!swipeRef.current.active) return;
      const { dir, dx } = swipeRef.current;
      swipeRef.current.active = false;
      setSlideOffset(0);
      if (dir === 'back' && dx >= 68) {
        goBack();
      } else if (dir === 'forward' && dx <= -68) {
        goForward();
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length === 1) {
        startGesture(e.touches[0].clientX, e.touches[0].clientY, e.target);
      }
    };
    const onTouchMove = (e) => {
      if (e.touches.length === 1) {
        moveGesture(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => endGesture();

    const onMouseDown = (e) => {
      if (e.button === 0) startGesture(e.clientX, e.clientY, e.target);
    };
    const onMouseMove = (e) => moveGesture(e.clientX, e.clientY);
    const onMouseUp = () => endGesture();

    // Trackpad two-finger horizontal swipes (left-to-right Back & right-to-left Forward)
    const onWheel = (e) => {
      if (wheelBackRef.current.lock) return;
      if (e.target.closest?.('.bn-shelf, .bn-carousel__stage, .bn-sidebar-nav')) return;
      if (Math.abs(e.deltaY) >= 16) return;

      if (e.deltaX < -8 && canGoBack) {
        wheelBackRef.current.accumX += Math.abs(e.deltaX);
        setSlideOffset(Math.min(110, wheelBackRef.current.accumX * 0.7));
        window.clearTimeout(wheelBackRef.current.timer);
        if (wheelBackRef.current.accumX >= 90) {
          wheelBackRef.current.accumX = 0;
          wheelBackRef.current.lock = true;
          setSlideOffset(0);
          goBack();
          window.setTimeout(() => {
            wheelBackRef.current.lock = false;
          }, 500);
          return;
        }
        wheelBackRef.current.timer = window.setTimeout(() => {
          wheelBackRef.current.accumX = 0;
          setSlideOffset(0);
        }, 220);
      } else if (e.deltaX > 8 && canGoForward) {
        wheelBackRef.current.accumX += Math.abs(e.deltaX);
        setSlideOffset(-Math.min(110, wheelBackRef.current.accumX * 0.7));
        window.clearTimeout(wheelBackRef.current.timer);
        if (wheelBackRef.current.accumX >= 90) {
          wheelBackRef.current.accumX = 0;
          wheelBackRef.current.lock = true;
          setSlideOffset(0);
          goForward();
          window.setTimeout(() => {
            wheelBackRef.current.lock = false;
          }, 500);
          return;
        }
        wheelBackRef.current.timer = window.setTimeout(() => {
          wheelBackRef.current.accumX = 0;
          setSlideOffset(0);
        }, 220);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [canGoBack, canGoForward, isStandaloneView, goBack, goForward]);

  const openFullBookReader = (book) => {
    const targetBook = book || activeCatalog[0];
    navigate('detail', null, targetBook.id);
  };

  const openChapterReader = (book, chapterIndex = 0, pageNumber = null) => {
    const targetBook = book || activeCatalog[0];
    if (!hasAuthenticatedReaderSession()) {
      setPendingAction({
        type: 'read',
        book: targetBook,
        chapterIndex,
        pageNumber,
      });
      setAuthNotice('Please log in or create an account to read this book.');
      navigate('login', null, targetBook.id);
      return;
    }
    navigate('reader', null, targetBook.id, chapterIndex, pageNumber);
  };

  const handleAddToBag = (book) => {
    if (!user) {
      setPendingAction({ type: 'bag', book });
      setAuthNotice(
        'Please log in or create an account to add physical books to your Bag.'
      );
      navigate('login');
      return;
    }
    setBagItems((prev) => [...prev, book]);
    if (!hasMockAuthSession() && getAccessToken()) {
      addCartItem(book.id, 1).catch(() => {});
    }
    showToast(`“${book.title}” added to your Bag.`);
  };

  const handleBuyPhysicalBook = (book) => {
    if (!user) {
      setPendingAction({ type: 'buy', book });
      setAuthNotice(
        'Please log in or create an account to purchase physical books.'
      );
      navigate('login');
      return;
    }
    const alreadyInBag = bagItems.some((item) => item.id === book.id);
    if (!alreadyInBag) {
      setBagItems((prev) => [...prev, book]);
      if (!hasMockAuthSession() && getAccessToken()) {
        addCartItem(book.id, 1).catch(() => {});
      }
    }
    navigate('checkout');
  };

  const handleToggleWishlist = (book) => {
    if (!user) {
      setPendingAction({ type: 'wishlist', book });
      setAuthNotice(
        'Please log in or create an account to save books to your Wishlist.'
      );
      navigate('login');
      return;
    }

    setWishlistItems((prev) => {
      const exists = prev.some((item) => item.id === book.id);
      if (exists) {
        showToast(`“${book.title}” removed from Wishlist.`);
        return prev.filter((item) => item.id !== book.id);
      }
      showToast(`“${book.title}” saved to Wishlist.`);
      return [...prev, book];
    });
  };

  const handleAuthSuccess = (nextUser) => {
    setUser(nextUser);
    setAuthNotice('');
    setNavDirection('back');
    clearSavedAuthReturnState();

    if (pendingAction) {
      if (pendingAction.type === 'read') {
        const readTargetBook = pendingAction.book || BOOKS[0];
        const savedChapter = pendingAction.chapterIndex ?? 0;
        const savedPage = pendingAction.pageNumber ?? null;
        setPendingAction(null);
        const returnStack = stripAuthEntries(historyStack);
        const readerStack = [
          ...returnStack,
          {
            view: 'reader',
            bookId: readTargetBook.id,
            chapterIndex: savedChapter,
            pageNumber: savedPage,
          },
        ];
        historyRef.current = readerStack;
        setHistoryStack(readerStack);
        try {
          window.history.replaceState({ bnIdx: readerStack.length - 1 }, '');
        } catch {
          // Ignore history API limits
        }
        showToast(`Welcome ${nextUser.name}! Opening “${readTargetBook.title}”.`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      } else if (pendingAction.type === 'buy') {
        const boughtBook = pendingAction.book;
        setBagItems((prev) =>
          prev.some((b) => b.id === boughtBook.id) ? prev : [...prev, boughtBook]
        );
        if (!hasMockAuthSession() && getAccessToken()) {
          addCartItem(boughtBook.id, 1).catch(() => {});
        }
        setPendingAction(null);
        const returnStack = stripAuthEntries(historyStack);
        const checkoutStack = [
          ...returnStack,
          { view: 'checkout', bookId: boughtBook.id },
        ];
        historyRef.current = checkoutStack;
        setHistoryStack(checkoutStack);
        showToast(`Welcome ${nextUser.name}! Ready for delivery checkout.`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      } else if (pendingAction.type === 'bag') {
        setBagItems((prev) => [...prev, pendingAction.book]);
        if (!hasMockAuthSession() && getAccessToken()) {
          addCartItem(pendingAction.book.id, 1).catch(() => {});
        }
        showToast(
          `Welcome ${nextUser.name}! “${pendingAction.book.title}” added to your Bag.`
        );
      } else if (pendingAction.type === 'wishlist') {
        setWishlistItems((prev) =>
          prev.some((b) => b.id === pendingAction.book.id)
            ? prev
            : [...prev, pendingAction.book]
        );
        showToast(
          `Welcome ${nextUser.name}! “${pendingAction.book.title}” saved to Wishlist.`
        );
      }
      setPendingAction(null);
    } else {
      showToast(`Welcome back, ${nextUser.name}.`);
    }

    const returnStack = stripAuthEntries(historyStack);
    historyRef.current = returnStack;
    setHistoryStack(returnStack);
    try {
      window.history.replaceState({ bnIdx: returnStack.length - 1 }, '');
    } catch {
      // Ignore history API limits
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await logoutWithJwt();
    setUser(null);
    setPendingAction(null);
    clearSavedAuthReturnState();
    setDrawerOpen(false);
    if (
      ['reader', 'checkout', 'payment', 'orders', 'library', 'downloads'].includes(
        currentView
      )
    ) {
      const homeEntry = [{ view: 'home', bookId: BOOKS[0].id }];
      historyRef.current = homeEntry;
      forwardRef.current = [];
      setForwardStack([]);
      setHistoryStack(homeEntry);
    }
    showToast('Signed out of BOOKNOVA.');
  };

  const openProtectedDrawer = (tab) => {
    if (!hasAuthenticatedSession(user)) {
      setAuthNotice('Please log in to view your protected Bag and Wishlist.');
      navigate('login');
      return;
    }
    setDrawerTab(tab);
    setDrawerOpen(true);
  };

  // Handle expired JWT refresh failures emitted by Axios response interceptor
  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      setDrawerOpen(false);
      setAuthNotice('Your session expired. Please log in again.');
      navigate('login');
    };
    window.addEventListener('booknova:auth-expired', handleExpired);
    return () => window.removeEventListener('booknova:auth-expired', handleExpired);
  }, [navigate]);

  const handleUpdateBagQty = (book, delta) => {
    let nextItems = bagItems;
    if (delta > 0) {
      nextItems = [...bagItems, book];
    } else {
      const idx = bagItems.findIndex((item) => item.id === book.id);
      if (idx === -1) return;
      nextItems = [...bagItems.slice(0, idx), ...bagItems.slice(idx + 1)];
    }
    setBagItems(nextItems);
    const nextQtyForBook = nextItems.filter((item) => item.id === book.id).length;
    if (!hasMockAuthSession() && getAccessToken()) {
      updateCartItemQty(book.id, nextQtyForBook).catch(() => {});
    }

    if (promoOffer.code === 'BOOKNOVA10') {
      const nextSub = nextItems.reduce((sum, item) => sum + item.price, 0);
      setPromoOffer({ code: 'BOOKNOVA10', discount: Math.round(nextSub * 0.1) });
    } else if (promoOffer.code === 'FIRSTREAD') {
      const nextSub = nextItems.reduce((sum, item) => sum + item.price, 0);
      setPromoOffer({
        code: 'FIRSTREAD',
        discount: Math.min(75, Math.round(nextSub * 0.15)),
      });
    }
  };

  const handleCheckout = () => {
    setDrawerOpen(false);
    navigate('checkout');
  };

  const handleCompleteOrder = async (verifiedOrder) => {
    const newOrderId = verifiedOrder.order_number || verifiedOrder.id;
    setRecentOrderId(newOrderId);
    setTrackedOrderId(newOrderId);
    setConfirmedOrderPopup(verifiedOrder);
    setOrders((prev) => [
      verifiedOrder,
      ...prev.filter((o) => (o.order_number || o.id) !== newOrderId),
    ]);
    setBagItems([]);
    setPromoOffer({ code: '', discount: 0 });
    setCheckoutDraft(null);

    await hydrateStoreUserState();

    const base = historyRef.current.filter(
      (entry) => entry.view !== 'checkout' && entry.view !== 'payment'
    );
    const nextOrdersStack = [
      ...base,
      { view: 'orders', bookId: base[base.length - 1]?.bookId || BOOKS[0].id },
    ];
    historyRef.current = nextOrdersStack;
    forwardRef.current = [];
    setForwardStack([]);
    setHistoryStack(nextOrdersStack);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Order ${newOrderId} confirmed! Digital edition unlocked in My Library.`);
  };

  const handleCancelOrder = async (orderNumber) => {
    try {
      const updated = await cancelPhysicalOrder(orderNumber);
      if (updated) {
        setOrders((prev) =>
          prev.map((o) =>
            (o.order_number || o.id) === orderNumber ? updated : o
          )
        );
      }
      await hydrateStoreUserState();
      showToast(`Order ${orderNumber} cancelled.`);
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Unable to cancel this order.');
    }
  };

  const handleRequestRefund = async (orderNumber, reason = '') => {
    try {
      const res = await requestOrderRefund(orderNumber, reason);
      if (res?.order) {
        setOrders((prev) =>
          prev.map((o) =>
            (o.order_number || o.id) === orderNumber ? res.order : o
          )
        );
      }
      await hydrateStoreUserState();
      showToast(res?.message || `Refund initiated for Order ${orderNumber}.`);
      return res;
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Unable to process refund for this order.';
      showToast(msg);
      return null;
    }
  };

  const handleProgressUpdated = useCallback((bookSlug, savedProgress) => {
    setLibraryBooks((prev) =>
      prev.map((entry) =>
        (entry.id || entry.slug) === bookSlug
          ? {
              ...entry,
              last_page: savedProgress.last_page,
              total_reader_pages: savedProgress.total_pages,
              progress_percent: savedProgress.progress_percent,
              completed: savedProgress.completed,
            }
          : entry
      )
    );
  }, [routerNavigate]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className={`bn-app bn-subtle-paper ${isStandaloneView ? 'is-auth-fullscreen' : ''}`}
        data-theme={theme}
      >
        {/* Left-edge visual indicator revealed while sliding page left -> right */}
        {!isStandaloneView && slideOffset > 10 && (
          <div
            className="bn-slide-back-cue"
            style={{
              opacity: Math.min(1, slideOffset / 65),
              transform: `translateY(-50%) translateX(${Math.round(
                Math.min(28, slideOffset * 0.25)
              )}px)`,
            }}
            aria-hidden="true"
          >
            <ChevronLeft size={18} />
            <span>Previous Page</span>
          </div>
        )}

        {/* Right-edge visual indicator revealed while sliding page right -> left */}
        {!isStandaloneView && slideOffset < -10 && (
          <div
            className="bn-slide-forward-cue"
            style={{
              opacity: Math.min(1, Math.abs(slideOffset) / 65),
              transform: `translateY(-50%) translateX(${Math.round(
                -Math.min(28, Math.abs(slideOffset) * 0.25)
              )}px)`,
            }}
            aria-hidden="true"
          >
            <span>{forwardStack.length > 0 ? 'Next Page' : 'Explore Books'}</span>
            <ChevronRight size={18} />
          </div>
        )}

        {!isStandaloneView && (
          <Navbar
            currentView={currentView}
            user={user}
            bagCount={bagItems.length}
            wishlistCount={wishlistItems.length}
            libraryCount={libraryBooks.length}
            ordersCount={ordersCount}
            onNavigate={navigate}
            onOpenBag={() => openProtectedDrawer('bag')}
            onOpenWishlist={() => openProtectedDrawer('wishlist')}
            onOpenLibrary={() => navigate('library')}
            onOpenDownloads={() => navigate('downloads')}
            onLogout={handleLogout}
          />
        )}

        <main
          className="bn-main-stage"
          style={{
            transform: slideOffset !== 0 ? `translateX(${slideOffset}px)` : undefined,
            transition: slideOffset !== 0 ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={
                isAuthView
                  ? 'auth-book'
                  : `${currentView}-${
                      currentView === 'reader' || currentView === 'detail'
                        ? readerBook.id
                        : 'view'
                    }`
              }
              initial={{ opacity: 0, x: navDirection === 'back' ? -26 : 26 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: navDirection === 'back' ? 26 : -26 }}
              transition={{ duration: 0.22, ease: PAGE_EASE }}
            >
              {currentView === 'home' && (
                <>
                  <Hero
                    books={activeCatalog}
                    ready={heroReady}
                    onExploreBooks={() => navigate('explore')}
                    onStartReading={openFullBookReader}
                    onReadBook={openChapterReader}
                  />

                  {siteContent?.visibleSections?.bookCorner !== false && (
                    <BookCorner
                      books={activeCatalog}
                      user={user}
                      wishlistIds={wishlistItems.map((b) => b.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onAddToBag={handleAddToBag}
                      onStartReading={openFullBookReader}
                      onReadBook={openChapterReader}
                    />
                  )}

                  {siteContent?.visibleSections?.categories !== false && (
                    <Categories
                      books={activeCatalog}
                      onAddToBag={handleAddToBag}
                      onStartReading={openFullBookReader}
                      onReadBook={openChapterReader}
                    />
                  )}

                  {siteContent?.visibleSections?.newArrivals !== false && (
                    <NewArrivals
                      books={activeCatalog}
                      onAddToBag={handleAddToBag}
                      onStartReading={openFullBookReader}
                      onReadBook={openChapterReader}
                    />
                  )}

                  {siteContent?.visibleSections?.features !== false && (
                    <Features
                      featuredBook={activeCatalog[1] || activeCatalog[0]}
                      onStartReading={openFullBookReader}
                      onReadBook={openChapterReader}
                      onExploreBooks={() => navigate('explore')}
                    />
                  )}
                </>
              )}

              {currentView === 'explore' && (
                <ExplorePage
                  books={activeCatalog}
                  wishlistIds={wishlistItems.map((b) => b.id)}
                  onAddToBag={handleAddToBag}
                  onToggleWishlist={handleToggleWishlist}
                  onStartReading={openFullBookReader}
                />
              )}

              {currentView === 'detail' && (
                <BookDetailPage
                  book={readerBook}
                  user={user}
                  wishlistIds={wishlistItems.map((b) => b.id)}
                  purchasedBookIds={libraryBooks.map((b) => b.id || b.slug)}
                  onBack={goBack}
                  onAddToBag={handleAddToBag}
                  onBuyPhysicalBook={handleBuyPhysicalBook}
                  onToggleWishlist={handleToggleWishlist}
                  onReadBook={openChapterReader}
                  onDownloadBook={(b) =>
                    showToast(`Downloaded “${b.title}” edition.`)
                  }
                />
              )}

              {currentView === 'reader' && (
                <ProtectedRoute
                  user={user}
                  redirectNotice="Please log in or create an account to read this book."
                  onUnauthenticated={(msg) => {
                    setAuthNotice(msg);
                    navigate('login', null, readerBook.id);
                  }}
                >
                  <ReaderPage
                    book={readerBook}
                    initialChapter={currentEntry.chapterIndex ?? 0}
                    initialPage={currentEntry.pageNumber ?? null}
                    user={user}
                    onBack={goBack}
                    onAddToBag={handleAddToBag}
                    onBuyNow={handleBuyPhysicalBook}
                    onProgressUpdated={handleProgressUpdated}
                  />
                </ProtectedRoute>
              )}

              {(currentView === 'checkout' || currentView === 'payment') && (
                <CheckoutPage
                  items={bagItems}
                  user={user}
                  initialDraft={checkoutDraft}
                  promoCode={promoOffer.code}
                  promoDiscount={promoOffer.discount}
                  onApplyPromo={(code, discount) => setPromoOffer({ code, discount })}
                  onUpdateItemQty={handleUpdateBagQty}
                  onBack={goBack}
                  onCompleteOrder={handleCompleteOrder}
                />
              )}

              {currentView === 'orders' && (
                <OrdersPage
                  orders={orders}
                  recentOrderId={recentOrderId}
                  initialTrackedOrderId={trackedOrderId}
                  onExplore={() => navigate('explore')}
                  onCancelOrder={handleCancelOrder}
                  onRequestRefund={handleRequestRefund}
                />
              )}

              {(currentView === 'library' || currentView === 'downloads') && (
                <LibraryPage
                  key={currentView}
                  initialTab={currentView === 'downloads' ? 'downloads' : 'library'}
                  libraryBooks={libraryBooks}
                  onExplore={() => navigate('explore')}
                  onReadBook={(book, chIdx = 0, lastPage = 1) =>
                    openChapterReader(book, chIdx, lastPage)
                  }
                  onDownloadBook={(b) =>
                    showToast(`Downloaded “${b.title}” edition.`)
                  }
                />
              )}

              {isAuthView && (
                <AuthPage
                  mode={currentView === 'signup' || currentView === 'signin' ? 'signup' : 'login'}
                  notice={authNotice}
                  onSuccess={handleAuthSuccess}
                  onCancel={goBack}
                  onOpenAdminLogin={() => routerNavigate('/admin/login')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {currentView === 'home' && <Footer onNavigate={navigate} />}

        {(currentView === 'home' || currentView === 'explore') && !aiOpen && (
          <div className="bn-ai-fab-dock">
            {!aiPopupDismissed && (
              <motion.div
                className="bn-ai-cloud-popup"
                initial={{ opacity: 0, y: 8, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              >
                <button
                  type="button"
                  className="bn-ai-cloud-btn"
                  onClick={() => setAiOpen(true)}
                  aria-label="Open Novie mood assistant from greeting cloud"
                >
                  <Cloud size={16} className="bn-ai-cloud-icon" aria-hidden="true" />
                  <span>
                    <strong>Hi!</strong> How can I help?
                  </span>
                </button>
                <button
                  type="button"
                  className="bn-ai-cloud-cancel"
                  onClick={() => setAiPopupDismissed(true)}
                  aria-label="Close greeting popup"
                  title="Close popup"
                >
                  <X size={13} strokeWidth={2.2} />
                </button>
                <span className="bn-ai-cloud-puff" aria-hidden="true" />
              </motion.div>
            )}

            <button
              type="button"
              className="bn-ai-fab"
              onClick={() => setAiOpen(true)}
              aria-label="Open Novie mood assistant"
            >
              <Bot size={17} strokeWidth={1.85} />
              <span>Ask Novie</span>
            </button>
          </div>
        )}

        <BookNovaAI
          open={aiOpen}
          books={activeCatalog}
          onClose={() => setAiOpen(false)}
          onStartReading={openFullBookReader}
          onReadBook={openChapterReader}
          onAddToBag={handleAddToBag}
        />

        {drawerOpen && (
          <ProtectedRoute
            user={user}
            onUnauthenticated={(msg) => {
              setDrawerOpen(false);
              setAuthNotice(msg);
              navigate('login');
            }}
          >
            <BagDrawer
              open={drawerOpen}
              activeTab={drawerTab}
              onChangeTab={setDrawerTab}
              items={bagItems}
              wishlistItems={wishlistItems}
              ordersCount={ordersCount}
              onClose={() => setDrawerOpen(false)}
              onRemoveItem={(idx) => {
                const removed = bagItems[idx];
                const nextItems = bagItems.filter((_, i) => i !== idx);
                setBagItems(nextItems);
                if (removed && !hasMockAuthSession() && getAccessToken()) {
                  const nextQty = nextItems.filter((b) => b.id === removed.id).length;
                  updateCartItemQty(removed.id, nextQty).catch(() => {});
                }
              }}
              onAddToBag={handleAddToBag}
              onRemoveWishlist={handleToggleWishlist}
              onCheckout={handleCheckout}
              onViewOrders={() => navigate('orders')}
            />
          </ProtectedRoute>
        )}

        <SearchModal
          open={searchOpen}
          books={activeCatalog}
          onClose={() => setSearchOpen(false)}
          onSelectBook={openFullBookReader}
          onAddToBag={handleAddToBag}
        />

        {showSplash && (
          <SplashScreen
            onFadeStart={() => {
              window.scrollTo({ top: 0, behavior: 'auto' });
              setHeroReady(true);
            }}
            onComplete={() => {
              window.scrollTo({ top: 0, behavior: 'auto' });
              setHeroReady(true);
              setShowSplash(false);
            }}
          />
        )}

        <OrderConfirmedModal
          order={confirmedOrderPopup}
          onClose={() => setConfirmedOrderPopup(null)}
          onReadBook={(b) => openChapterReader(b, 0, 1)}
          onTrackOrder={(orderId) => {
            setTrackedOrderId(orderId);
            navigate('orders');
          }}
          onViewOrders={() => navigate('orders')}
        />

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              className="bn-toast"
              role="status"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

function PortalToastBar() {
  const { toastMsg } = useMarketplace();
  return (
    <AnimatePresence>
      {toastMsg && (
        <motion.div
          className="ad-toast-float"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
        >
          {toastMsg}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MarketplaceProvider>
      <PortalToastBar />
      <Routes>
        <Route path="/admin/login" element={<PortalAuthScreen mode="login" />} />
        <Route path="/admin/signin" element={<PortalAuthScreen mode="login" />} />
        <Route path="/admin/signup" element={<PortalAuthScreen mode="signup" />} />
        <Route path="/portal/login" element={<PortalAuthScreen mode="login" />} />
        <Route path="/vendor/*" element={<VendorDashboardApp />} />
        <Route path="/superadmin/*" element={<SuperAdminApp />} />
        <Route path="/admin/*" element={<SuperAdminApp />} />
        <Route path="*" element={<BookNovaStorefront />} />
      </Routes>
    </MarketplaceProvider>
  );
}
