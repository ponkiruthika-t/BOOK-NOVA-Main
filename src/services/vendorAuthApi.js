import {
  API_BASE_URL,
  AUTH_ENDPOINTS,
  portalApiClient,
  isBackendReadyFor,
  parseApiErrorPayload,
  refreshPortalAccessToken,
} from './apiClient';
import {
  getPortalAccessToken,
  getPortalRefreshToken,
  getPortalStoredUser,
  getPortalRememberPreference,
  setPortalRememberedEmail,
  setPortalAuthSession,
  clearPortalAuthSession,
  isTokenExpired,
} from './tokenStorage';

const VENDOR_AUTH_FIELD_MAP = {
  full_name: 'fullName',
  business_name: 'storeName',
  bookstore_name: 'storeName',
  email: 'signupEmail',
  phone: 'signupPhone',
  password: 'signupPassword',
  password_confirm: 'confirmPassword',
  new_password: 'newPassword',
  confirm_password: 'confirmNewPassword',
  otp: 'otp',
};

/**
 * Parse DRF validation & OTP security errors into friendly inline + top-level feedback.
 */
export function parseVendorAuthError(error, fallbackMessage) {
  const { message, fieldErrors, data } = parseApiErrorPayload(
    error,
    fallbackMessage,
    VENDOR_AUTH_FIELD_MAP,
    ['code', 'status_code']
  );

  return {
    message,
    fieldErrors,
    code: data?.code || '',
    retryAfter: Number(data?.retry_after_seconds || 0),
    remainingAttempts:
      data?.remaining_attempts !== undefined && data?.remaining_attempts !== null
        ? Number(data.remaining_attempts)
        : null,
  };
}

function mapBackendUserToPortalSession(apiUser, fallbackEmail = '') {
  if (!apiUser) return null;
  const effRole = apiUser.effective_role || apiUser.role || 'vendor';
  const isSuper = effRole === 'super_admin' || Boolean(apiUser.is_superuser);
  const fullName =
    apiUser.full_name ||
    apiUser.name ||
    (apiUser.email || fallbackEmail).split('@')[0];
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return {
    id: isSuper ? `adm-${apiUser.id}` : `adm-vendor-${apiUser.vendor_id || apiUser.id}`,
    dbUserId: apiUser.id,
    vendorDbId: apiUser.vendor_id || null,
    vendorId: apiUser.vendor_id ? `DB-VND-${apiUser.vendor_id}` : null,
    storeName: isSuper
      ? 'BOOKNOVA HQ'
      : apiUser.bookstore_name || `${fullName}'s Books`,
    name: fullName,
    email: apiUser.email || fallbackEmail,
    phone: apiUser.phone || '',
    role: isSuper ? 'Super Admin' : 'Admin · Vendor',
    portalRole: isSuper ? 'super_admin' : 'admin',
    designation: isSuper ? 'Platform Owner' : 'Bookstore Owner',
    vendorStatus: apiUser.vendor_status || null,
    emailVerified: Boolean(apiUser.email_verified),
    avatarInitials: initials || 'BN',
    isBackendSession: true,
  };
}

function ensureBackendUrl() {
  if (!API_BASE_URL) {
    throw new Error(
      'Backend API URL (VITE_API_BASE_URL) is not configured in .env.'
    );
  }
}

export async function registerVendorAndSendOtp({
  fullName,
  businessName,
  email,
  phone,
  password,
  confirmPassword,
}) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorRegister, {
    full_name: fullName.trim(),
    business_name: businessName.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password,
    password_confirm: confirmPassword,
  });
  return res.data;
}

export async function verifyVendorSignupOtp({ email, otp, challengeToken }) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorSignupVerify, {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
    challenge_token: challengeToken || '',
  });
  return res.data;
}

export async function loginVendorStep1({ email, password }) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorLogin, {
    email: email.trim().toLowerCase(),
    password,
  });
  return res.data;
}

export async function loginPortalUnified({
  email,
  password,
  rememberMe = getPortalRememberPreference(),
}) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.portalLogin, {
    email: email.trim().toLowerCase(),
    password,
  });
  const data = res.data || {};
  if (data.otp_required) {
    return {
      otpRequired: true,
      portalRole: data.portal_role || 'admin',
      ...data,
    };
  }
  const access = data.access || null;
  const refresh = data.refresh || null;
  if (!access) {
    throw new Error('Authentication server did not issue valid portal tokens.');
  }
  const portalUser = mapBackendUserToPortalSession(data.user, email);
  const persist = Boolean(rememberMe);
  setPortalAuthSession({
    access,
    refresh,
    user: portalUser,
    rememberMe: persist,
  });
  setPortalRememberedEmail(portalUser.email || email, persist);
  return {
    otpRequired: false,
    access,
    refresh,
    portalUser,
  };
}

export async function verifyVendorLoginOtp({
  email,
  otp,
  challengeToken,
  rememberMe = getPortalRememberPreference(),
}) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorLoginVerify, {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
    challenge_token: challengeToken || '',
  });
  const data = res.data || {};
  const access = data.access || null;
  const refresh = data.refresh || null;
  if (!access) {
    throw new Error('Authentication tokens were not issued.');
  }
  const portalUser = mapBackendUserToPortalSession(data.user, email);
  const persist = Boolean(rememberMe);
  setPortalAuthSession({ access, refresh, user: portalUser, rememberMe: persist });
  setPortalRememberedEmail(portalUser.email || email, persist);
  return { access, refresh, portalUser };
}

export async function resendVendorOtp({ email, purpose, challengeToken = '' }) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorOtpResend, {
    email: email.trim().toLowerCase(),
    purpose,
    challenge_token: challengeToken,
  });
  return res.data;
}

export async function sendVendorForgotPasswordOtp({ email }) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorForgotSend, {
    email: email.trim().toLowerCase(),
  });
  return res.data;
}

export async function verifyVendorForgotPasswordOtp({
  email,
  otp,
  challengeToken,
}) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorForgotVerify, {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
    challenge_token: challengeToken || '',
  });
  return res.data;
}

export async function resetVendorPasswordWithOtp({
  email,
  resetToken,
  newPassword,
  confirmPassword,
}) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.vendorForgotReset, {
    email: email.trim().toLowerCase(),
    reset_token: resetToken,
    new_password: newPassword,
    confirm_password: confirmPassword,
  });
  return res.data;
}

export async function loginSuperAdminBackend({
  email,
  password,
  rememberMe = getPortalRememberPreference(),
}) {
  ensureBackendUrl();
  const res = await portalApiClient.post(AUTH_ENDPOINTS.login, {
    email: email.trim().toLowerCase(),
    password,
  });
  const data = res.data || {};
  const portalUser = mapBackendUserToPortalSession(data.user, email);
  if (!portalUser || portalUser.portalRole !== 'super_admin') {
    throw new Error('These credentials do not hold Super Admin access.');
  }
  const persist = Boolean(rememberMe);
  setPortalAuthSession({
    access: data.access,
    refresh: data.refresh,
    user: portalUser,
    rememberMe: persist,
  });
  setPortalRememberedEmail(portalUser.email || email, persist);
  return { access: data.access, refresh: data.refresh, portalUser };
}

export async function logoutPortalBackend() {
  const refresh = getPortalRefreshToken();
  try {
    if (API_BASE_URL && isBackendReadyFor('logout') && refresh) {
      await portalApiClient.post(AUTH_ENDPOINTS.logout, { refresh });
    }
  } catch {
    // Clear local tokens even if server refresh blacklist fails
  } finally {
    clearPortalAuthSession();
  }
}

export async function hydratePortalSession() {
  const access = getPortalAccessToken();
  const refresh = getPortalRefreshToken();
  const cached = getPortalStoredUser();

  if (!access && !refresh) {
    return null;
  }

  if (API_BASE_URL && isBackendReadyFor('me')) {
    try {
      if ((!access || isTokenExpired(access)) && refresh) {
        await refreshPortalAccessToken();
      }
      const currentAccess = getPortalAccessToken();
      if (currentAccess && !isTokenExpired(currentAccess, 0)) {
        const res = await portalApiClient.get(AUTH_ENDPOINTS.me);
        const hydrated = mapBackendUserToPortalSession(res.data);
        if (hydrated) {
          setPortalAuthSession({
            access: getPortalAccessToken(),
            refresh: getPortalRefreshToken(),
            user: hydrated,
            rememberMe: getPortalRememberPreference(),
          });
          return hydrated;
        }
      }
    } catch {
      clearPortalAuthSession();
      return null;
    }
  }

  return cached || null;
}

export async function fetchBackendVendorApplications() {
  const token = getPortalAccessToken();
  if (!API_BASE_URL || !token) return [];
  const res = await portalApiClient.get(AUTH_ENDPOINTS.vendorApplications);
  return res.data?.vendors || [];
}

export async function updateBackendVendorApplicationStatus(
  vendorDbId,
  nextStatus,
  reason = ''
) {
  const token = getPortalAccessToken();
  if (!API_BASE_URL || !token || !vendorDbId) return null;
  const res = await portalApiClient.post(
    `${AUTH_ENDPOINTS.vendorApplications}${vendorDbId}/status/`,
    {
      status: nextStatus,
      reason: reason || '',
    }
  );
  return res.data?.vendor || null;
}
