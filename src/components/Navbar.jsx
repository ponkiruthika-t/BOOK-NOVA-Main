import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  X,
  User,
  ChevronDown,
  ShoppingBag,
  Heart,
  Download,
  Package,
  BookMarked,
  LogOut,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo/BrandLogo';
import '../styles/Navbar.css';

export const THEMES = [
  { id: 'ivory', label: 'Sage & Ivory', swatch: '#5F7765' },
  { id: 'parchment', label: 'Champagne Sand', swatch: '#C7A97C' },
  { id: 'espresso', label: 'Warm Espresso', swatch: '#6F4330' },
  { id: 'sapphire', label: 'Midnight Sapphire', swatch: '#1B3863' },
  { id: 'obsidian', label: 'Obsidian Dark', swatch: '#121614' },
];

/**
 * Merged Fixed Top Navigation Bar aligned seamlessly with the Ivory & Forest Green canvas.
 */
export function Navbar({
  currentView = 'home',
  user = null,
  bagCount = 0,
  wishlistCount = 0,
  libraryCount = 0,
  ordersCount = 0,
  onNavigate,
  onOpenBag,
  onOpenWishlist,
  onOpenLibrary,
  onOpenDownloads,
  onLogout,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    setProfileOpen(false);
  }, [currentView, user]);

  useEffect(() => {
    if (!profileOpen) return;

    const handlePointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  const userInitials = user?.name
    ? user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : 'BN';

  useEffect(() => {
    const updateScrollState = () => {
      const y = window.scrollY || 0;
      setScrolled(y > 14);

      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(100, Math.max(0, (y / maxScroll) * 100)));

      if (currentView !== 'home') return;

      const offset = y + 160;
      const featuresEl = document.getElementById('features');
      const arrivalsEl = document.getElementById('arrivals');
      const cornerEl = document.getElementById('book-corner');

      if (featuresEl && offset >= featuresEl.offsetTop) {
        setActiveSection('about');
      } else if (arrivalsEl && offset >= arrivalsEl.offsetTop) {
        setActiveSection('arrivals');
      } else if (cornerEl && offset >= cornerEl.offsetTop) {
        setActiveSection('book-corner');
      } else {
        setActiveSection('home');
      }
    };

    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [currentView]);

  const handleNavClick = (view, sectionId) => {
    setMobileOpen(false);
    if (view === 'home') {
      setActiveSection(
        sectionId === 'book-corner'
          ? 'book-corner'
          : sectionId === 'arrivals'
          ? 'arrivals'
          : sectionId === 'features'
          ? 'about'
          : 'home'
      );
    }
    onNavigate?.(view, sectionId);
  };

  const hidePrimaryLinks = currentView !== 'home';

  return (
    <header className={`bn-nav-wrap ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="bn-nav">
        <div className="bn-nav__brand">
          <BrandLogo
            size="md"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
          />
        </div>

        {!hidePrimaryLinks && (
          <nav className="bn-nav__links" aria-label="Primary navigation">
            <button
              type="button"
              className={`bn-nav__link-btn ${
                currentView === 'home' && activeSection === 'home' ? 'is-active' : ''
              }`}
              onClick={() => handleNavClick('home')}
            >
              Home
            </button>
            <button
              type="button"
              className={`bn-nav__link-btn ${
                currentView === 'home' && activeSection === 'book-corner'
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => handleNavClick('home', 'book-corner')}
            >
              Book Corner
            </button>
            <button
              type="button"
              className={`bn-nav__link-btn ${
                currentView === 'home' && activeSection === 'arrivals'
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => handleNavClick('home', 'arrivals')}
            >
              Arrivals
            </button>
            <button
              type="button"
              className={`bn-nav__link-btn ${
                currentView === 'home' && activeSection === 'about'
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => handleNavClick('home', 'features')}
            >
              About
            </button>
          </nav>
        )}

        <div className="bn-nav__right">
          <div className="bn-nav__actions">
            {user ? (
              <div className="bn-profile-wrap" ref={profileRef}>
                <button
                  type="button"
                  className={`bn-profile-btn ${profileOpen ? 'is-open' : ''}`}
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  aria-label={`Open profile menu for ${user.name}`}
                >
                  <span className="bn-profile-avatar" aria-hidden="true">
                    {userInitials || <User size={14} />}
                  </span>
                  <span className="bn-profile-label">Profile</span>
                  <ChevronDown
                    size={15}
                    className={`bn-profile-chevron ${profileOpen ? 'is-rotated' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      className="bn-profile-menu"
                      role="menu"
                      aria-label="Reader profile menu"
                      initial={{ opacity: 0, y: 10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="bn-profile-header">
                        <span className="bn-profile-header__avatar" aria-hidden="true">
                          {userInitials}
                        </span>
                        <div className="bn-profile-header__meta">
                          <span className="bn-profile-header__name">{user.name}</span>
                          <span className="bn-profile-header__sub">
                            {user.email || 'BookNova Member'}
                          </span>
                        </div>
                      </div>

                      <div className="bn-profile-section-label">Shelf &amp; Reading</div>

                      <div className="bn-profile-list">
                        <button
                          type="button"
                          role="menuitem"
                          className={`bn-profile-item ${currentView === 'library' ? 'is-active' : ''}`}
                          onClick={() => {
                            setProfileOpen(false);
                            if (onOpenLibrary) {
                              onOpenLibrary();
                            } else {
                              onNavigate?.('library');
                            }
                          }}
                        >
                          <span className="bn-profile-icon-tile" aria-hidden="true">
                            <BookMarked size={15} />
                          </span>
                          <span className="bn-profile-item__text">
                            <span className="bn-profile-item__title">My Library</span>
                            <span className="bn-profile-item__desc">Continue reading</span>
                          </span>
                          <span className="bn-profile-badge">{libraryCount}</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          className={`bn-profile-item ${currentView === 'downloads' ? 'is-active' : ''}`}
                          onClick={() => {
                            setProfileOpen(false);
                            if (onOpenDownloads) {
                              onOpenDownloads();
                            } else {
                              onNavigate?.('downloads');
                            }
                          }}
                        >
                          <span className="bn-profile-icon-tile" aria-hidden="true">
                            <Download size={15} />
                          </span>
                          <span className="bn-profile-item__text">
                            <span className="bn-profile-item__title">Downloads</span>
                            <span className="bn-profile-item__desc">Offline files</span>
                          </span>
                        </button>
                      </div>

                      <div className="bn-profile-divider" />

                      <div className="bn-profile-section-label">Bag &amp; Orders</div>

                      <div className="bn-profile-list">
                        <button
                          type="button"
                          role="menuitem"
                          className="bn-profile-item"
                          onClick={() => {
                            setProfileOpen(false);
                            onOpenBag?.();
                          }}
                        >
                          <span className="bn-profile-icon-tile" aria-hidden="true">
                            <ShoppingBag size={15} />
                          </span>
                          <span className="bn-profile-item__text">
                            <span className="bn-profile-item__title">Bag</span>
                            <span className="bn-profile-item__desc">Ready to checkout</span>
                          </span>
                          <span className="bn-profile-badge">{bagCount}</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          className="bn-profile-item"
                          onClick={() => {
                            setProfileOpen(false);
                            onOpenWishlist?.();
                          }}
                        >
                          <span className="bn-profile-icon-tile" aria-hidden="true">
                            <Heart size={15} />
                          </span>
                          <span className="bn-profile-item__text">
                            <span className="bn-profile-item__title">Wishlist</span>
                            <span className="bn-profile-item__desc">Saved favourites</span>
                          </span>
                          <span className="bn-profile-badge">{wishlistCount}</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          className={`bn-profile-item ${currentView === 'orders' ? 'is-active' : ''}`}
                          onClick={() => {
                            setProfileOpen(false);
                            handleNavClick('orders');
                          }}
                        >
                          <span className="bn-profile-icon-tile" aria-hidden="true">
                            <Package size={15} />
                          </span>
                          <span className="bn-profile-item__text">
                            <span className="bn-profile-item__title">Orders</span>
                            <span className="bn-profile-item__desc">Track physical delivery</span>
                          </span>
                          <span className="bn-profile-badge">{ordersCount}</span>
                        </button>
                      </div>

                      <div className="bn-profile-divider" />

                      <div className="bn-profile-footer">
                        <button
                          type="button"
                          role="menuitem"
                          className="bn-profile-item bn-profile-item--danger"
                          onClick={() => {
                            setProfileOpen(false);
                            onLogout?.();
                          }}
                        >
                          <span className="bn-profile-icon-tile bn-profile-icon-tile--danger" aria-hidden="true">
                            <LogOut size={15} />
                          </span>
                          <span className="bn-profile-item__text">
                            <span className="bn-profile-item__title">Log out</span>
                          </span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className={`bn-text-btn ${currentView === 'login' ? 'is-active' : ''}`}
                  onClick={() => handleNavClick('login')}
                >
                  Log in
                </button>

                <button
                  type="button"
                  className={`bn-text-btn bn-text-btn--cta ${
                    currentView === 'signin' || currentView === 'signup' ? 'is-active' : ''
                  }`}
                  onClick={() => handleNavClick('signup')}
                >
                  Sign Up
                </button>
              </>
            )}

            <button
              type="button"
              className="bn-menu-toggle"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </div>

      {scrolled && (
        <span
          className="bn-nav__progress-line"
          style={{ width: `${scrollProgress}%` }}
          aria-hidden="true"
        />
      )}

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="bn-mobile-drawer"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <nav className="bn-mobile-drawer__links" aria-label="Mobile navigation">
              {!hidePrimaryLinks && (
                <>
                  <button
                    type="button"
                    className={`bn-mobile-drawer__link ${
                      activeSection === 'home' ? 'is-active' : ''
                    }`}
                    onClick={() => handleNavClick('home')}
                  >
                    Home
                  </button>
                  <button
                    type="button"
                    className={`bn-mobile-drawer__link ${
                      activeSection === 'book-corner' ? 'is-active' : ''
                    }`}
                    onClick={() => handleNavClick('home', 'book-corner')}
                  >
                    Book Corner
                  </button>
                  <button
                    type="button"
                    className={`bn-mobile-drawer__link ${
                      activeSection === 'arrivals' ? 'is-active' : ''
                    }`}
                    onClick={() => handleNavClick('home', 'arrivals')}
                  >
                    Arrivals
                  </button>
                  <button
                    type="button"
                    className={`bn-mobile-drawer__link ${
                      activeSection === 'about' ? 'is-active' : ''
                    }`}
                    onClick={() => handleNavClick('home', 'features')}
                  >
                    About
                  </button>
                </>
              )}

              {!user ? (
                <div className="bn-mobile-auth">
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => handleNavClick('login')}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => handleNavClick('signup')}
                  >
                    Sign Up
                  </button>
                </div>
              ) : (
                <div className="bn-mobile-auth bn-mobile-auth--col">
                  <div className="bn-mobile-profile-chip">
                    <span className="bn-profile-avatar" aria-hidden="true">
                      {userInitials}
                    </span>
                    <div>
                      <div className="bn-mobile-profile-name">{user.name}</div>
                      <div className="bn-mobile-profile-sub">
                        {user.email || 'BookNova Reader'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => {
                      setMobileOpen(false);
                      if (onOpenLibrary) {
                        onOpenLibrary();
                      } else {
                        onNavigate?.('library');
                      }
                    }}
                  >
                    My Library ({libraryCount})
                  </button>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenBag?.();
                    }}
                  >
                    Bag ({bagCount})
                  </button>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenWishlist?.();
                    }}
                  >
                    Wishlist ({wishlistCount})
                  </button>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => {
                      setMobileOpen(false);
                      if (onOpenDownloads) {
                        onOpenDownloads();
                      } else {
                        onNavigate?.('downloads');
                      }
                    }}
                  >
                    Downloads
                  </button>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link"
                    onClick={() => handleNavClick('orders')}
                  >
                    Orders ({ordersCount})
                  </button>
                  <button
                    type="button"
                    className="bn-mobile-drawer__link bn-mobile-drawer__link--danger"
                    onClick={() => {
                      setMobileOpen(false);
                      onLogout?.();
                    }}
                  >
                    Log out
                  </button>
                </div>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
