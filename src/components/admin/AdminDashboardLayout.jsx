import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  ShoppingCart,
  Store,
  BookOpen,
  IndianRupee,
  Wallet,
  RotateCcw,
  Star,
  Tag,
  Bell,
  Users,
  BarChart3,
  Settings,
  UserCircle,
  LogOut,
  Search,
  Menu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  X,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo/BrandLogo';
import { AdminConfirmDialog, rankSearchMatch } from './AdminShared';

export const ADMIN_SIDEBAR_ITEMS = [
  { key: 'overview', path: '/admin/overview', label: 'Dashboard Overview', icon: LayoutDashboard, group: 'Core' },
  { key: 'orders', path: '/admin/orders', label: 'Order Management', icon: ShoppingCart, group: 'Core' },
  { key: 'vendors', path: '/admin/vendors', label: 'Vendor Management', icon: Store, group: 'Core' },
  { key: 'books', path: '/admin/books', label: 'Book & Catalog Management', icon: BookOpen, group: 'Core' },
  { key: 'finance', path: '/admin/finance', label: 'Finance & Revenue', icon: IndianRupee, group: 'Finance' },
  { key: 'payouts', path: '/admin/payouts', label: 'Vendor Payouts', icon: Wallet, group: 'Finance' },
  { key: 'refunds', path: '/admin/refunds', label: 'Refund Management', icon: RotateCcw, group: 'Finance' },
  { key: 'reviews', path: '/admin/reviews', label: 'Reviews & Ratings', icon: Star, group: 'Engagement' },
  { key: 'offers', path: '/admin/offers', label: 'Offers & Promotions', icon: Tag, group: 'Engagement' },
  { key: 'notifications', path: '/admin/notifications', label: 'Notifications', icon: Bell, group: 'Engagement' },
  { key: 'staff', path: '/admin/staff', label: 'Staff & Access Management', icon: Users, group: 'Governance' },
  { key: 'reports', path: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3, group: 'Governance' },
  { key: 'settings', path: '/admin/settings', label: 'Platform Settings', icon: Settings, group: 'System' },
  { key: 'profile', path: '/admin/profile', label: 'Admin Profile', icon: UserCircle, group: 'System' },
];

export function AdminDashboardLayout({
  activeKey = 'overview',
  sidebarItems = ADMIN_SIDEBAR_ITEMS,
  groups = ['Core', 'Finance', 'Engagement', 'Governance', 'System'],
  brandTargetPath = '/superadmin/overview',
  portalLabel = 'Super Admin Portal',
  notificationsPath = '/superadmin/notifications',
  profilePath = '/superadmin/profile',
  settingsPath = '/superadmin/settings',
  searchRoutes = {
    order: '/superadmin/orders',
    vendor: '/superadmin/vendors',
    book: '/superadmin/books',
    offer: '/superadmin/website-content',
  },
  adminUser,
  notifications = [],
  onMarkAllNotificationsRead,
  orders = [],
  vendors = [],
  books = [],
  offers = [],
  customers = [],
  submissions = [],
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  showGlobalSearch = true,
  onLogout,
  children,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [internalSearchQuery, setInternalSearchQuery] = useState('');
  const searchQuery =
    typeof controlledSearchQuery === 'string' ? controlledSearchQuery : internalSearchQuery;
  const setSearchQuery = useCallback(
    (next) => {
      if (onSearchQueryChange) {
        onSearchQueryChange(next);
      } else {
        setInternalSearchQuery(next);
      }
    },
    [onSearchQueryChange]
  );
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [slideOffset, setSlideOffset] = useState(0);
  const [historyDepth, setHistoryDepth] = useState(1);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const mainRef = useRef(null);
  const historyStackRef = useRef([location.pathname]);
  const isBackPopRef = useRef(false);
  const navDirRef = useRef('forward');
  const swipeRef = useRef({ active: false, startX: 0, startY: 0, dx: 0 });
  const wheelBackRef = useRef({ accumX: 0, timer: null, lock: false });

  useEffect(() => {
    const currentPath = location.pathname;
    const stack = historyStackRef.current;
    if (isBackPopRef.current) {
      isBackPopRef.current = false;
    } else if (stack[stack.length - 1] !== currentPath) {
      navDirRef.current = 'forward';
      stack.push(currentPath);
      if (stack.length > 30) {
        historyStackRef.current = stack.slice(-30);
      }
    }
    setHistoryDepth(historyStackRef.current.length);
  }, [location.pathname]);

  const canSlideBack = historyDepth > 1 || location.pathname !== brandTargetPath;

  const handleSlideBack = useCallback(() => {
    if (!canSlideBack) return;
    const stack = historyStackRef.current;
    navDirRef.current = 'back';
    if (stack.length > 1) {
      stack.pop();
      const targetPath = stack[stack.length - 1];
      isBackPopRef.current = true;
      setHistoryDepth(stack.length);
      navigate(targetPath);
      return;
    }
    if (location.pathname !== brandTargetPath) {
      historyStackRef.current = [brandTargetPath];
      isBackPopRef.current = true;
      setHistoryDepth(1);
      navigate(brandTargetPath);
    }
  }, [canSlideBack, location.pathname, brandTargetPath, navigate]);

  useEffect(() => {
    if (!canSlideBack) {
      setSlideOffset(0);
      return undefined;
    }

    const isBlockedTarget = (target) =>
      Boolean(
        target?.closest?.(
          'input, select, textarea, button, a, label, form, .ad-table-wrap, .ad-modal-backdrop, .ad-popover, .ad-sidebar'
        )
      );

    const startGesture = (clientX, clientY, target) => {
      if (isBlockedTarget(target)) return;
      const rect = mainRef.current?.getBoundingClientRect();
      const leftBound = rect?.left ?? 0;
      const areaWidth = rect?.width ?? window.innerWidth;
      const localX = clientX - leftBound;
      const triggerZone = Math.min(360, areaWidth * 0.65);

      if (localX >= 0 && localX <= triggerZone) {
        swipeRef.current = {
          active: true,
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
      if (dy > 55 && Math.abs(dx) < 28) {
        swipeRef.current.active = false;
        setSlideOffset(0);
        return;
      }
      if (dx > 0) {
        swipeRef.current.dx = dx;
        if (dx > 10) {
          window.getSelection?.()?.removeAllRanges?.();
        }
        setSlideOffset(Math.min(125, dx * 0.6));
      }
    };

    const endGesture = () => {
      if (!swipeRef.current.active) return;
      const { dx } = swipeRef.current;
      swipeRef.current.active = false;
      setSlideOffset(0);
      if (dx >= 64) {
        handleSlideBack();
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

    const onWheel = (e) => {
      if (wheelBackRef.current.lock) return;
      if (e.target.closest?.('.ad-table-wrap, .ad-sidebar, .ad-modal-backdrop, .ad-popover')) return;
      if (Math.abs(e.deltaY) >= 16) return;

      if (e.deltaX < -8) {
        wheelBackRef.current.accumX += Math.abs(e.deltaX);
        setSlideOffset(Math.min(110, wheelBackRef.current.accumX * 0.65));
        window.clearTimeout(wheelBackRef.current.timer);
        if (wheelBackRef.current.accumX >= 88) {
          wheelBackRef.current.accumX = 0;
          wheelBackRef.current.lock = true;
          setSlideOffset(0);
          handleSlideBack();
          window.setTimeout(() => {
            wheelBackRef.current.lock = false;
          }, 480);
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
      window.clearTimeout(wheelBackRef.current.timer);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [canSlideBack, handleSlideBack]);

  useEffect(() => {
    const closePopovers = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', closePopovers);
    return () => document.removeEventListener('mousedown', closePopovers);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const globalResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];

    sidebarItems.forEach((item) => {
      const score = rankSearchMatch(q, item.label, item.key, item.group);
      if (score !== -1) {
        results.push({
          id: `nav-${item.key}`,
          label: item.label,
          kind: 'Page',
          path: item.path,
          score,
        });
      }
    });

    orders.forEach((o) => {
      const score = rankSearchMatch(q, o.orderId, o.customer, o.book, o.orderStatus);
      if (score !== -1) {
        results.push({
          id: o.orderId,
          label: `${o.orderId} · ${o.customer} (${o.book})`,
          kind: 'Order',
          path: searchRoutes.order,
          state: { selectedOrderId: o.orderId },
          score,
        });
      }
    });

    books.forEach((b) => {
      const titleText = b.bookName || b.title || '';
      const score = rankSearchMatch(q, titleText, b.author, b.category, b.isbn);
      if (score !== -1) {
        results.push({
          id: b.id,
          label: `${titleText} — ${b.author}`,
          kind: 'Book',
          path: searchRoutes.book,
          state: { selectedBookId: b.id },
          score,
        });
      }
    });

    submissions.forEach((s) => {
      const score = rankSearchMatch(q, s.title, s.author, s.vendorName, s.category);
      if (score !== -1) {
        results.push({
          id: `sub-${s.id}`,
          label: `${s.title} (${s.vendorName || s.status})`,
          kind: 'Submission',
          path: searchRoutes.submission || searchRoutes.book,
          score,
        });
      }
    });

    vendors.forEach((v) => {
      const score = rankSearchMatch(q, v.storeName, v.ownerName, v.city, v.id);
      if (score !== -1) {
        results.push({
          id: v.id,
          label: `${v.storeName} (${v.ownerName})`,
          kind: 'Vendor',
          path: searchRoutes.vendor,
          score,
        });
      }
    });

    customers.forEach((c) => {
      const score = rankSearchMatch(q, c.name, c.email, c.city, c.id);
      if (score !== -1) {
        results.push({
          id: c.id,
          label: `${c.name} · ${c.city || c.email}`,
          kind: 'Customer',
          path: searchRoutes.customer || searchRoutes.order,
          score,
        });
      }
    });

    offers.forEach((of) => {
      const score = rankSearchMatch(q, of.code, of.title);
      if (score !== -1) {
        results.push({
          id: of.id,
          label: `${of.code} · ${of.title}`,
          kind: 'Offer',
          path: searchRoutes.offer,
          score,
        });
      }
    });

    results.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    return results.slice(0, 10);
  }, [searchQuery, sidebarItems, orders, vendors, books, submissions, customers, offers, searchRoutes]);

  useEffect(() => {
    setActiveSearchIdx(0);
  }, [searchQuery]);

  const navigateToResult = (res) => {
    if (!res) return;
    setSearchDropdownOpen(false);
    setSearchQuery('');
    navigate(res.path, res.state ? { state: res.state } : undefined);
  };

  const activeSidebarItem = sidebarItems.find((item) => item.key === activeKey);
  const resolvedSectionTitle =
    activeSidebarItem?.label ||
    (activeKey === 'profile'
      ? 'Admin Profile'
      : activeKey === 'settings'
      ? 'Settings'
      : activeKey === 'notifications'
      ? 'Notifications'
      : portalLabel);

  const roleSubtitle = portalLabel?.toLowerCase().includes('vendor')
    ? 'Vendor Portal'
    : 'Super Admin Portal';

  const mainNavItems = sidebarItems.filter((item) => !item.footer);
  const footerNavItems = sidebarItems.filter((item) => item.footer);

  const renderNavLink = (item) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.key}
        to={item.path}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) => `ad-nav-link ${isActive ? 'is-active' : ''}`}
        title={item.label}
      >
        <Icon size={17} strokeWidth={1.85} />
        <span className="ad-nav-link__text">{item.label}</span>
        {item.key === 'notifications' && unreadCount > 0 && (
          <span className="ad-nav-link__badge">{unreadCount}</span>
        )}
      </NavLink>
    );
  };

  return (
    <div
      className={`ad-shell ${collapsed ? 'is-collapsed' : ''} ${
        mobileOpen ? 'is-mobile-open' : ''
      }`}
    >
      <div
        className="ad-mobile-backdrop"
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside className="ad-sidebar" aria-label={portalLabel || 'Admin Sidebar'}>
        <div className="ad-sidebar__head">
          <button
            type="button"
            className="ad-sidebar__brand"
            onClick={() => navigate(brandTargetPath)}
            aria-label="BOOKNOVA Portal Overview"
          >
            <BrandLogo
              variant="dark"
              size="sm"
              as="div"
              wave="hover"
              showName={!collapsed}
            />
            {!collapsed && (
              <span className="ad-sidebar__role-tag">{roleSubtitle}</span>
            )}
          </button>

          <button
            type="button"
            className="ad-sidebar__collapse-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        <nav className="ad-sidebar__nav">
          {mainNavItems.map(renderNavLink)}
        </nav>

        {footerNavItems.length > 0 && (
          <div className="ad-sidebar__foot">
            {footerNavItems.map(renderNavLink)}
          </div>
        )}
      </aside>

      <div className={`ad-main ${slideOffset > 6 ? 'is-sliding' : ''}`} ref={mainRef}>
        {slideOffset > 10 && (
          <div className="ad-slide-cue-anchor" aria-hidden="true">
            <div
              className="ad-slide-back-cue"
              style={{
                opacity: Math.min(1, slideOffset / 60),
                transform: `translateY(-50%) translateX(${Math.round(
                  Math.min(26, slideOffset * 0.25)
                )}px)`,
              }}
            >
              <ChevronLeft size={16} />
              <span>Previous Page</span>
            </div>
          </div>
        )}

        <header className="ad-topbar">
          <div className="ad-topbar__left">
            <button
              type="button"
              className="ad-mobile-menu-btn"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle admin sidebar"
            >
              <Menu size={18} />
            </button>

            <BrandLogo
              variant="dark"
              size="sm"
              as="div"
              className="ad-topbar__mobile-logo"
            />
          </div>

          <div className="ad-topbar__center">
            {showGlobalSearch ? (
              <div className="ad-global-search" ref={searchRef}>
                <Search size={15} className="ad-global-search__icon" />
                <input
                  type="text"
                  className="ad-global-search__input"
                  placeholder={
                    portalLabel?.toLowerCase().includes('vendor')
                      ? 'Search orders, books, inventory, pages...'
                      : 'Search orders, vendors, books, pages...'
                  }
                  value={searchQuery}
                  onFocus={() => setSearchDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && globalResults.length > 0) {
                      e.preventDefault();
                      setActiveSearchIdx((idx) => (idx + 1) % globalResults.length);
                    } else if (e.key === 'ArrowUp' && globalResults.length > 0) {
                      e.preventDefault();
                      setActiveSearchIdx((idx) =>
                        (idx - 1 + globalResults.length) % globalResults.length
                      );
                    } else if (e.key === 'Enter' && globalResults.length > 0) {
                      e.preventDefault();
                      navigateToResult(globalResults[activeSearchIdx] || globalResults[0]);
                    } else if (e.key === 'Escape') {
                      setSearchDropdownOpen(false);
                      setSearchQuery('');
                    }
                  }}
                  aria-label="Global admin search"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="ad-global-search__clear"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchDropdownOpen(false);
                    }}
                    aria-label="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
                {searchDropdownOpen && globalResults.length > 0 && (
                  <div className="ad-search-results">
                    {globalResults.map((res, idx) => (
                      <button
                        key={`${res.kind}-${res.id}`}
                        type="button"
                        className={`ad-search-item ${idx === activeSearchIdx ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveSearchIdx(idx)}
                        onClick={() => navigateToResult(res)}
                      >
                        <span>{res.label}</span>
                        <small>{res.kind}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <h1 className="ad-topbar__section-title">{resolvedSectionTitle}</h1>
            )}
          </div>

          <div className="ad-topbar__right">
            <div className="ad-popover-wrap" ref={notifRef}>
              <button
                type="button"
                className="ad-icon-btn"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
              >
                <Bell size={16} />
                {unreadCount > 0 && <span className="ad-dot-badge">{unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="ad-popover" role="menu">
                  <div className="ad-popover__head">
                    <strong>Notifications ({unreadCount})</strong>
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--pista"
                      onClick={onMarkAllNotificationsRead}
                    >
                      Mark all read
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {notifications.slice(0, 4).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="ad-menu-item"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate(n.targetSection || notificationsPath);
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: n.read ? 500 : 700, fontSize: '0.78rem' }}>
                            {n.title}
                          </div>
                          <small style={{ color: 'var(--ad-text-muted)' }}>
                            {n.timestamp}
                          </small>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div style={{ marginTop: 8, textAlign: 'center' }}>
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--ghost"
                      style={{ width: '100%' }}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(notificationsPath);
                      }}
                    >
                      Open Notification Centre
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="ad-popover-wrap" ref={profileRef}>
              <button
                type="button"
                className="ad-profile-pill"
                onClick={() => setProfileOpen((prev) => !prev)}
              >
                <span className="ad-avatar-sm">
                  {adminUser?.avatarUrl ? (
                    <img
                      src={adminUser.avatarUrl}
                      alt={adminUser?.name || 'Admin'}
                      className="ad-avatar-sm__img"
                    />
                  ) : (
                    adminUser?.avatarInitials || 'VR'
                  )}
                </span>
                <span className="ad-profile-pill__meta">
                  <b>{adminUser?.name || 'Vikramaditya Rao'}</b>
                  <span>{adminUser?.role || 'Super Admin'}</span>
                </span>
                <ChevronDown size={14} />
              </button>

              {profileOpen && (
                <div className="ad-popover ad-popover--sm" role="menu">
                  {profilePath && (
                    <button
                      type="button"
                      className="ad-menu-item"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate(profilePath);
                      }}
                    >
                      <UserCircle size={15} />
                      <span>Admin Profile</span>
                    </button>
                  )}
                  {settingsPath && (
                    <button
                      type="button"
                      className="ad-menu-item"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate(settingsPath);
                      }}
                    >
                      <Settings size={15} />
                      <span>Settings</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="ad-menu-item"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/');
                    }}
                  >
                    <ExternalLink size={15} />
                    <span>Customer Storefront</span>
                  </button>
                  <button
                    type="button"
                    className="ad-menu-item ad-menu-item--danger"
                    onClick={() => {
                      setProfileOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          className="ad-content"
          style={{
            transform: slideOffset > 0 ? `translateX(${slideOffset}px)` : undefined,
            transition: slideOffset > 0 ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0.72, x: navDirRef.current === 'back' ? -24 : 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {!showGlobalSearch && (
                <div className="ad-mobile-sec-title">{resolvedSectionTitle}</div>
              )}
              {children}
            </motion.div>
        </main>
      </div>

      <AdminConfirmDialog
        open={logoutConfirmOpen}
        title="Sign Out of Admin Portal"
        message="Confirm signing out of the BookNova Multi-Role Management Portal. Any unsaved edits in local preview remain intact until page reload."
        confirmLabel="Sign Out"
        tone="danger"
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          onLogout?.();
        }}
      />
    </div>
  );
}
