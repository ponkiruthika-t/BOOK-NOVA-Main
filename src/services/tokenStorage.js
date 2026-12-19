/**
 * BOOKNOVA JWT Session & Token Storage Utility
 * Persists session data in localStorage when "Remember Me" is checked,
 * or sessionStorage when unchecked. Never stores plain-text passwords.
 */

const ACCESS_KEY = 'booknova-access-token';
const REFRESH_KEY = 'booknova-refresh-token';
const USER_KEY = 'booknova-user';
const MOCK_SESSION_KEY = 'booknova-mock-auth-session';
const REMEMBER_KEY = 'booknova-remember-me';
const REMEMBERED_EMAIL_KEY = 'booknova-remembered-email';

/**
 * Enable temporary mock authentication strictly in local Vite development
 * when VITE_ENABLE_MOCK_AUTH=true is explicitly set. Production builds
 * (including Vercel) set import.meta.env.DEV to false and always disable this.
 */
export function isMockAuthEnabled() {
  if (!import.meta.env.DEV) return false;
  return String(import.meta.env.VITE_ENABLE_MOCK_AUTH || '').trim().toLowerCase() === 'true';
}

function getStorage(preferLocal) {
  if (typeof window === 'undefined') return null;
  try {
    if (preferLocal) return window.localStorage;
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function getRememberPreference() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REMEMBER_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setRememberPreference(rememberMe) {
  if (typeof window === 'undefined') return;
  try {
    if (rememberMe) {
      window.localStorage.setItem(REMEMBER_KEY, 'true');
    } else {
      window.localStorage.removeItem(REMEMBER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getRememberedEmail() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export function setRememberedEmail(email, rememberMe) {
  if (typeof window === 'undefined') return;
  try {
    const clean = String(email || '').trim().toLowerCase();
    if (rememberMe && clean) {
      window.localStorage.setItem(REMEMBER_KEY, 'true');
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, clean);
    } else if (!rememberMe) {
      window.localStorage.removeItem(REMEMBER_KEY);
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function readFromStores(key) {
  if (typeof window === 'undefined') return null;
  try {
    return (
      window.localStorage.getItem(key) ??
      window.sessionStorage.getItem(key) ??
      null
    );
  } catch {
    return null;
  }
}

export function getAccessToken() {
  return readFromStores(ACCESS_KEY);
}

export function getRefreshToken() {
  return readFromStores(REFRESH_KEY);
}

export function getStoredUser() {
  const raw = readFromStores(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setAuthSession({ access, refresh, user, rememberMe }) {
  if (typeof window === 'undefined') return;
  const persist = Boolean(rememberMe);
  const target = getStorage(persist);

  try {
    [ACCESS_KEY, REFRESH_KEY, USER_KEY, MOCK_SESSION_KEY].forEach((k) => {
      window.localStorage?.removeItem(k);
      window.sessionStorage?.removeItem(k);
    });
    if (persist) {
      window.localStorage.setItem(REMEMBER_KEY, 'true');
    } else {
      window.localStorage.removeItem(REMEMBER_KEY);
    }

    if (access) target?.setItem(ACCESS_KEY, access);
    if (refresh) target?.setItem(REFRESH_KEY, refresh);
    if (user) target?.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function getMockAuthSessionMarker() {
  const raw = readFromStores(MOCK_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setMockAuthSession({ user, rememberMe }) {
  if (!isMockAuthEnabled()) {
    throw new Error('Mock authentication is only permitted in local development.');
  }
  if (typeof window === 'undefined') return;
  const persist = Boolean(rememberMe);
  const target = getStorage(persist);

  try {
    // Ensure zero JWT access/refresh tokens exist for a mock session
    [ACCESS_KEY, REFRESH_KEY, USER_KEY, MOCK_SESSION_KEY].forEach((k) => {
      window.localStorage?.removeItem(k);
      window.sessionStorage?.removeItem(k);
    });
    if (persist) {
      window.localStorage.setItem(REMEMBER_KEY, 'true');
    } else {
      window.localStorage.removeItem(REMEMBER_KEY);
    }

    const mockUser = user ? { ...user, isMockSession: true } : null;
    if (mockUser) target?.setItem(USER_KEY, JSON.stringify(mockUser));
    target?.setItem(
      MOCK_SESSION_KEY,
      JSON.stringify({
        active: true,
        mode: 'mock',
        email: mockUser?.email || '',
        createdAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function hasMockAuthSession() {
  if (!isMockAuthEnabled()) return false;
  const marker = getMockAuthSessionMarker();
  const user = getStoredUser();
  return Boolean(
    marker &&
      marker.active === true &&
      marker.mode === 'mock' &&
      user &&
      user.email
  );
}

export function hasAuthenticatedSession(user) {
  if (!user) return false;
  if (hasMockAuthSession()) return true;
  const token = getAccessToken();
  return Boolean(token && (!isTokenExpired(token) || getRefreshToken()));
}

export function updateAccessTokens({ access, refresh }) {
  if (typeof window === 'undefined') return;
  const persist = getRememberPreference();
  const target = getStorage(persist);

  try {
    if (access) target?.setItem(ACCESS_KEY, access);
    if (refresh) target?.setItem(REFRESH_KEY, refresh);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    [window.localStorage, window.sessionStorage].forEach((store) => {
      store?.removeItem(ACCESS_KEY);
      store?.removeItem(REFRESH_KEY);
      store?.removeItem(USER_KEY);
      store?.removeItem(MOCK_SESSION_KEY);
    });
  } catch {
    // Ignore storage errors
  }
}

export function parseJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(window.atob(padded));
  } catch {
    return null;
  }
}

export function isTokenExpired(token, leewaySeconds = 15) {
  const payload = parseJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return true;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp <= nowSeconds + leewaySeconds;
}

// ---------------------------------------------------------------------------
// Portal-scoped JWT storage (Vendor Admin & Super Admin) kept strictly
// separate from Customer storefront sessions to avoid cross-tab collision.
// ---------------------------------------------------------------------------
const PORTAL_ACCESS_KEY = 'booknova-portal-access-token';
const PORTAL_REFRESH_KEY = 'booknova-portal-refresh-token';
const PORTAL_USER_KEY = 'booknova-portal-user';
const PORTAL_REMEMBER_KEY = 'booknova-portal-remember-me';
const PORTAL_REMEMBERED_EMAIL_KEY = 'booknova-portal-remembered-email';
const PORTAL_PROFILE_OVERRIDES_KEY = 'booknova-portal-profile-overrides-v1';

function buildPortalProfileKeys(user) {
  if (!user || typeof user !== 'object') return [];
  const role = user.portalRole || 'admin';
  const keys = [];
  if (user.accountKey) keys.push(String(user.accountKey));
  if (user.dbUserId) keys.push(`${role}:db:${user.dbUserId}`);
  if (user.id) keys.push(`${role}:id:${user.id}`);
  if (user.vendorId) keys.push(`${role}:vnd:${user.vendorId}`);
  if (user.email) keys.push(`${role}:email:${String(user.email).trim().toLowerCase()}`);
  return [...new Set(keys)];
}

function readProfileOverridesMap() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PORTAL_PROFILE_OVERRIDES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getPortalProfileOverride(user) {
  const keys = buildPortalProfileKeys(user);
  if (keys.length === 0) return null;
  const map = readProfileOverridesMap();
  for (const key of keys) {
    if (map[key] && typeof map[key] === 'object') {
      return map[key];
    }
  }
  return null;
}

export function savePortalProfileOverride(user, updates) {
  if (typeof window === 'undefined' || !user || !updates) return;
  const keys = buildPortalProfileKeys(user);
  if (keys.length === 0) return;
  try {
    const map = readProfileOverridesMap();
    const existing = getPortalProfileOverride(user) || {};
    const merged = {
      ...existing,
      ...(updates.name !== undefined ? { name: updates.name } : {}),
      ...(updates.email !== undefined ? { email: updates.email } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.avatarUrl !== undefined ? { avatarUrl: updates.avatarUrl } : {}),
      ...(updates.avatarInitials !== undefined ? { avatarInitials: updates.avatarInitials } : {}),
    };
    keys.forEach((key) => {
      map[key] = merged;
    });
    if (updates.email) {
      const role = user.portalRole || 'admin';
      map[`${role}:email:${String(updates.email).trim().toLowerCase()}`] = merged;
    }
    window.localStorage.setItem(PORTAL_PROFILE_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function updatePortalStoredUser(nextUser) {
  if (typeof window === 'undefined' || !nextUser) return;
  try {
    [window.localStorage, window.sessionStorage].forEach((store) => {
      if (store?.getItem(PORTAL_USER_KEY)) {
        store.setItem(PORTAL_USER_KEY, JSON.stringify(nextUser));
      }
    });
  } catch {
    // Ignore storage errors
  }
}

export function getPortalRememberPreference() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PORTAL_REMEMBER_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setPortalRememberPreference(rememberMe) {
  if (typeof window === 'undefined') return;
  try {
    if (rememberMe) {
      window.localStorage.setItem(PORTAL_REMEMBER_KEY, 'true');
    } else {
      window.localStorage.removeItem(PORTAL_REMEMBER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getPortalRememberedEmail() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(PORTAL_REMEMBERED_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export function setPortalRememberedEmail(email, rememberMe) {
  if (typeof window === 'undefined') return;
  try {
    const clean = String(email || '').trim().toLowerCase();
    if (rememberMe && clean) {
      window.localStorage.setItem(PORTAL_REMEMBER_KEY, 'true');
      window.localStorage.setItem(PORTAL_REMEMBERED_EMAIL_KEY, clean);
    } else if (!rememberMe) {
      window.localStorage.removeItem(PORTAL_REMEMBER_KEY);
      window.localStorage.removeItem(PORTAL_REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getPortalAccessToken() {
  return readFromStores(PORTAL_ACCESS_KEY);
}

export function getPortalRefreshToken() {
  return readFromStores(PORTAL_REFRESH_KEY);
}

export function getPortalStoredUser() {
  const raw = readFromStores(PORTAL_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setPortalAuthSession({ access, refresh, user, rememberMe }) {
  if (typeof window === 'undefined') return;
  const persist = Boolean(rememberMe);
  const target = getStorage(persist);
  const other = getStorage(!persist);

  try {
    [PORTAL_ACCESS_KEY, PORTAL_REFRESH_KEY, PORTAL_USER_KEY].forEach((k) =>
      other?.removeItem(k)
    );
    if (persist) {
      window.localStorage.setItem(PORTAL_REMEMBER_KEY, 'true');
    } else {
      window.localStorage.removeItem(PORTAL_REMEMBER_KEY);
    }
    if (access) target?.setItem(PORTAL_ACCESS_KEY, access);
    if (refresh) target?.setItem(PORTAL_REFRESH_KEY, refresh);
    if (user) target?.setItem(PORTAL_USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function updatePortalAccessTokens({ access, refresh }) {
  if (typeof window === 'undefined') return;
  const persist = getPortalRememberPreference();
  const target = getStorage(persist);

  try {
    if (access) target?.setItem(PORTAL_ACCESS_KEY, access);
    if (refresh) target?.setItem(PORTAL_REFRESH_KEY, refresh);
  } catch {
    // Ignore storage errors
  }
}

export function clearPortalAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    [window.localStorage, window.sessionStorage].forEach((store) => {
      store?.removeItem(PORTAL_ACCESS_KEY);
      store?.removeItem(PORTAL_REFRESH_KEY);
      store?.removeItem(PORTAL_USER_KEY);
    });
  } catch {
    // Ignore storage errors
  }
}
