import {
  apiClient,
  AUTH_ENDPOINTS,
  isBackendReadyFor,
  buildMissingBackendMessage,
  parseApiErrorPayload,
  refreshAccessToken,
} from './apiClient';
import {
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  getRememberPreference,
  setRememberPreference,
  setRememberedEmail,
  setAuthSession,
  setMockAuthSession,
  clearAuthSession,
  hasMockAuthSession,
  isMockAuthEnabled,
  isTokenExpired,
} from './tokenStorage';

const READER_AUTH_FIELD_MAP = {
  full_name: 'name',
  name: 'name',
  username: 'email',
  email: 'email',
  password: 'password',
  password1: 'password',
  password2: 'confirmPassword',
  password_confirm: 'confirmPassword',
  confirm_password: 'confirmPassword',
};

/**
 * Parse Django REST Framework & SimpleJWT validation/error responses
 * into clean field-level errors + top-level form message.
 */
export function parseDrfAuthError(error, fallbackMessage) {
  const { message, fieldErrors } = parseApiErrorPayload(
    error,
    fallbackMessage,
    READER_AUTH_FIELD_MAP,
    ['code']
  );
  return { message, fieldErrors };
}

function deriveNameFromEmail(email) {
  return (
    email
      .split('@')[0]
      .replace(/[^a-zA-Z0-9 ]/g, ' ')
      .trim() || 'Reader'
  );
}

/**
 * Authenticate reader via Axios + Django SimpleJWT.
 * Fails explicitly without faking success if backend endpoints are not configured.
 */
export async function loginWithJwt({ email, password, rememberMe }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (isMockAuthEnabled()) {
    if (!normalizedEmail) {
      throw new Error('Email Address is required.');
    }
    if (!password || !String(password).trim()) {
      throw new Error('Password is required.');
    }

    const user = {
      name: deriveNameFromEmail(normalizedEmail),
      email: normalizedEmail,
      isMockSession: true,
    };

    setMockAuthSession({ user, rememberMe: Boolean(rememberMe) });
    setRememberedEmail(user.email, Boolean(rememberMe));
    return { user, access: null, refresh: null, isMock: true };
  }

  if (!isBackendReadyFor('login')) {
    throw new Error(buildMissingBackendMessage('login'));
  }

  const response = await apiClient.post(AUTH_ENDPOINTS.login, {
    email: normalizedEmail,
    password,
  });

  const data = response.data || {};
  const access = data.access || data.token || data.tokens?.access || null;
  const refresh = data.refresh || data.tokens?.refresh || null;

  if (!access) {
    throw new Error('Authentication server did not return a valid JWT access token.');
  }

  const apiUser = data.user || {};
  const user = {
    name:
      apiUser.full_name ||
      apiUser.name ||
      (apiUser.first_name
        ? `${apiUser.first_name} ${apiUser.last_name || ''}`.trim()
        : deriveNameFromEmail(normalizedEmail)),
    email: apiUser.email || normalizedEmail,
  };

  setAuthSession({ access, refresh, user, rememberMe });
  setRememberedEmail(user.email || normalizedEmail, rememberMe);
  return { user, access, refresh };
}

/**
 * Register a new reader account via Axios + Django REST Framework.
 * Fails explicitly without faking success if backend endpoints are not configured.
 */
export async function registerWithJwt({
  fullName,
  email,
  password,
  confirmPassword,
  rememberMe = false,
}) {
  const cleanName = String(fullName || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (isMockAuthEnabled()) {
    if (!cleanName) {
      throw new Error('Full Name is required.');
    }
    if (!normalizedEmail) {
      throw new Error('Email Address is required.');
    }
    if (!password || !String(password).trim()) {
      throw new Error('Password is required.');
    }

    const user = {
      name: cleanName || deriveNameFromEmail(normalizedEmail),
      email: normalizedEmail,
      isMockSession: true,
    };

    setRememberPreference(Boolean(rememberMe));
    setRememberedEmail(user.email, Boolean(rememberMe));
    setMockAuthSession({ user, rememberMe: Boolean(rememberMe) });
    return {
      user,
      access: null,
      refresh: null,
      requiresLogin: false,
      isMock: true,
    };
  }

  if (!isBackendReadyFor('register')) {
    throw new Error(buildMissingBackendMessage('registration'));
  }

  const response = await apiClient.post(AUTH_ENDPOINTS.register, {
    full_name: cleanName,
    email: normalizedEmail,
    password,
    password_confirm: confirmPassword,
  });

  const data = response.data || {};
  const access = data.access || data.token || data.tokens?.access || null;
  const refresh = data.refresh || data.tokens?.refresh || null;
  const apiUser = data.user || {};

  const user = {
    name: apiUser.full_name || apiUser.name || cleanName,
    email: apiUser.email || normalizedEmail,
  };

  setRememberPreference(Boolean(rememberMe));
  setRememberedEmail(user.email || normalizedEmail, Boolean(rememberMe));

  if (access) {
    setAuthSession({ access, refresh, user, rememberMe: Boolean(rememberMe) });
    return { user, access, refresh, requiresLogin: false };
  }

  // Some Django registration endpoints return 201 Created without tokens and require login next
  return { user, access: null, refresh: null, requiresLogin: true };
}

/**
 * Send password recovery request via Axios.
 */
export async function requestPasswordReset({ email }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!isBackendReadyFor('passwordReset')) {
    throw new Error(buildMissingBackendMessage('password recovery'));
  }

  const response = await apiClient.post(AUTH_ENDPOINTS.passwordReset, {
    email: normalizedEmail,
  });

  return {
    message:
      response.data?.detail ||
      response.data?.message ||
      `Password reset instructions were sent to ${normalizedEmail}.`,
  };
}

/**
 * Trigger configurable OAuth sign-in / sign-up redirect (Google, Facebook, Apple)
 * without fabricating sessions when backend social auth endpoints are unset.
 */
export async function startSocialAuth(provider, { rememberMe } = {}) {
  const key = String(provider || '').toLowerCase();
  const label = key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Social';

  if (typeof rememberMe === 'boolean') {
    setRememberPreference(rememberMe);
  }

  if (!isBackendReadyFor(key)) {
    throw new Error(
      `Backend ${label} OAuth endpoint is not configured yet. Set VITE_API_BASE_URL and VITE_AUTH_${key.toUpperCase()}_PATH in .env.`
    );
  }

  if (key === 'google') {
    try {
      const response = await apiClient.get(AUTH_ENDPOINTS.google, {
        params: {
          response: 'json',
          origin: typeof window !== 'undefined' ? window.location.origin : '',
        },
      });
      const authUrl = response.data?.auth_url;
      if (!authUrl) {
        throw new Error('Google sign-in URL was not returned by the server.');
      }
      window.location.assign(authUrl);
      return;
    } catch (err) {
      const parsed = parseDrfAuthError(
        err,
        'Unable to connect to Google authentication service.'
      );
      throw new Error(parsed.message);
    }
  }

  window.location.assign(`${API_BASE_URL}${AUTH_ENDPOINTS[key]}`);
}

/**
 * Exchange single-use backend Google callback code for real SimpleJWT tokens.
 */
export async function exchangeGoogleOAuthCode(code) {
  if (!isBackendReadyFor('googleExchange')) {
    throw new Error(buildMissingBackendMessage('Google token exchange'));
  }

  const response = await apiClient.post(AUTH_ENDPOINTS.googleExchange, { code });
  const data = response.data || {};
  const access = data.access || data.token || null;
  const refresh = data.refresh || null;

  if (!access) {
    throw new Error('Authentication server did not return a valid JWT access token.');
  }

  const apiUser = data.user || {};
  const user = {
    name: apiUser.full_name || apiUser.name || deriveNameFromEmail(apiUser.email || ''),
    email: apiUser.email || '',
  };

  const rememberMe = getRememberPreference();
  setAuthSession({ access, refresh, user, rememberMe });
  setRememberedEmail(user.email, rememberMe);
  return { user, access, refresh };
}

/**
 * Invalidate refresh token on Django (when configured) and always clear local JWT session.
 */
export async function logoutWithJwt() {
  if (hasMockAuthSession()) {
    clearAuthSession();
    return;
  }

  const refresh = getRefreshToken();

  try {
    if (refresh && isBackendReadyFor('logout')) {
      await apiClient.post(AUTH_ENDPOINTS.logout, { refresh });
    }
  } catch {
    // Always clear client tokens even if server logout call fails
  } finally {
    clearAuthSession();
  }
}

/**
 * Hydrate active JWT session cleanly on page load; refresh expired access tokens or expire cleanly.
 */
export async function hydrateJwtSession() {
  if (hasMockAuthSession()) {
    return getStoredUser();
  }

  const access = getAccessToken();
  const refresh = getRefreshToken();
  const storedUser = getStoredUser();

  if (!access && !refresh) {
    clearAuthSession();
    return null;
  }

  // Only valid if access exists & isn't expired, OR can be refreshed cleanly
  if (access && !isTokenExpired(access)) {
    if (isBackendReadyFor('me')) {
      try {
        const res = await apiClient.get(AUTH_ENDPOINTS.me);
        const me = res.data || {};
        const user = {
          name: me.full_name || me.name || storedUser?.name || 'Reader',
          email: me.email || storedUser?.email || '',
        };
        setAuthSession({
          access,
          refresh,
          user,
          rememberMe: getRememberPreference(),
        });
        return user;
      } catch {
        clearAuthSession();
        return null;
      }
    }
    return storedUser;
  }

  if (refresh && isBackendReadyFor('refresh')) {
    try {
      await refreshAccessToken();
      return getStoredUser();
    } catch {
      clearAuthSession();
      return null;
    }
  }

  clearAuthSession();
  return null;
}
