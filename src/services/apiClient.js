import axios from 'axios';
import {
  getAccessToken,
  getRefreshToken,
  updateAccessTokens,
  clearAuthSession,
  hasMockAuthSession,
  getPortalAccessToken,
  getPortalRefreshToken,
  updatePortalAccessTokens,
  clearPortalAuthSession,
} from './tokenStorage';

/**
 * Shared Axios Client configured for Django REST Framework & SimpleJWT.
 * Endpoints must be configured via .env rather than hardcoded/invented.
 */

const normalizeBaseUrl = (url) => (url || '').trim().replace(/\/+$/, '');
const normalizePath = (path) => {
  const trimmed = (path || '').trim();
  if (!trimmed) return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

export const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);

// Route local Vite dev requests through Vite's same-origin proxy to eliminate CORS/PNA preflight blocks
const USE_DEV_API_PROXY =
  Boolean(import.meta.env.DEV) &&
  typeof window !== 'undefined' &&
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):8000$/i.test(API_BASE_URL);

export const AXIOS_BASE_URL = USE_DEV_API_PROXY ? '' : API_BASE_URL;

export const AUTH_ENDPOINTS = {
  login: normalizePath(import.meta.env.VITE_AUTH_LOGIN_PATH),
  register: normalizePath(import.meta.env.VITE_AUTH_REGISTER_PATH),
  refresh: normalizePath(import.meta.env.VITE_AUTH_REFRESH_PATH),
  logout: normalizePath(import.meta.env.VITE_AUTH_LOGOUT_PATH),
  me: normalizePath(import.meta.env.VITE_AUTH_USER_PATH),
  passwordReset: normalizePath(import.meta.env.VITE_AUTH_PASSWORD_RESET_PATH),
  google: normalizePath(import.meta.env.VITE_AUTH_GOOGLE_PATH),
  googleExchange: normalizePath(import.meta.env.VITE_AUTH_GOOGLE_EXCHANGE_PATH),
  facebook: normalizePath(import.meta.env.VITE_AUTH_FACEBOOK_PATH),
  apple: normalizePath(import.meta.env.VITE_AUTH_APPLE_PATH),
  vendorRegister:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_REGISTER_PATH) ||
    '/api/auth/vendor/register/',
  vendorSignupVerify:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_SIGNUP_VERIFY_PATH) ||
    '/api/auth/vendor/signup/verify-otp/',
  portalLogin:
    normalizePath(import.meta.env.VITE_AUTH_PORTAL_LOGIN_PATH) ||
    '/api/auth/portal/login/',
  vendorLogin:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_LOGIN_PATH) ||
    '/api/auth/vendor/login/',
  vendorLoginVerify:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_LOGIN_VERIFY_PATH) ||
    '/api/auth/vendor/login/verify-otp/',
  vendorOtpResend:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_OTP_RESEND_PATH) ||
    '/api/auth/vendor/otp/resend/',
  vendorForgotSend:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_FORGOT_SEND_PATH) ||
    '/api/auth/vendor/forgot-password/send-otp/',
  vendorForgotVerify:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_FORGOT_VERIFY_PATH) ||
    '/api/auth/vendor/forgot-password/verify-otp/',
  vendorForgotReset:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_FORGOT_RESET_PATH) ||
    '/api/auth/vendor/forgot-password/reset/',
  vendorApplications:
    normalizePath(import.meta.env.VITE_AUTH_VENDOR_APPS_PATH) ||
    '/api/auth/vendor/applications/',
};

export function isBackendReadyFor(endpointKey) {
  return Boolean(API_BASE_URL && AUTH_ENDPOINTS[endpointKey]);
}

export function parseApiErrorPayload(error, fallbackMessage, fieldMap = {}, ignoredKeys = ['code']) {
  if (!error?.response) {
    const rawMsg = error?.message || '';
    const friendlyMsg =
      error?.code === 'ERR_NETWORK' || /^network error$/i.test(rawMsg.trim())
        ? 'Cannot reach BookNova backend server (http://127.0.0.1:8000). Ensure Django is running and try again.'
        : rawMsg;
    return {
      message: friendlyMsg || fallbackMessage,
      fieldErrors: {},
      data: null,
    };
  }

  const httpStatus = error.response.status;
  const data = error.response.data;
  const fieldErrors = {};
  let message = '';

  if (typeof data === 'string') {
    const trimmed = data.trim();
    const isHtml = /^<!doctype/i.test(trimmed) || /^<html/i.test(trimmed);
    if (trimmed && !isHtml) {
      message = trimmed;
    }
  } else if (data && typeof data === 'object') {
    if (typeof data.detail === 'string') {
      message = data.detail;
    } else if (Array.isArray(data.detail) && data.detail[0]) {
      message = String(data.detail[0]);
    } else if (Array.isArray(data.non_field_errors) && data.non_field_errors[0]) {
      message = String(data.non_field_errors[0]);
    }

    Object.entries(data).forEach(([key, val]) => {
      const targetKey = fieldMap[key];
      const text = Array.isArray(val)
        ? String(val[0])
        : typeof val === 'string'
        ? val
        : '';
      if (targetKey && text) {
        fieldErrors[targetKey] = text;
      } else if (!message && text && !ignoredKeys.includes(key)) {
        message = text;
      }
    });
  }

  // Vite's dev proxy returns HTTP 500/502/504 with an empty or HTML body when Django is not running
  if (!message && Object.keys(fieldErrors).length === 0 && httpStatus >= 500) {
    message =
      'Cannot reach BookNova backend server (http://127.0.0.1:8000). Ensure Django is running and try again.';
  }

  return {
    message:
      message ||
      (Object.keys(fieldErrors).length > 0
        ? 'Please review the highlighted fields below.'
        : fallbackMessage),
    fieldErrors,
    data,
  };
}

export function buildMissingBackendMessage(actionName) {
  return `Backend authentication endpoints are not configured yet, so ${actionName} could not be submitted. Set VITE_API_BASE_URL and your Django endpoint URLs in .env to connect SimpleJWT.`;
}

export const apiClient = axios.create({
  baseURL: AXIOS_BASE_URL || undefined,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
});

// Single shared promise prevents concurrent 401 calls from triggering parallel refreshes
let activeRefreshPromise = null;

export async function refreshAccessToken() {
  if (!isBackendReadyFor('refresh')) {
    throw new Error('Refresh endpoint is not configured.');
  }

  const refresh = getRefreshToken();
  if (!refresh) {
    throw new Error('No refresh token available.');
  }

  if (!activeRefreshPromise) {
    activeRefreshPromise = axios
      .post(
        `${AXIOS_BASE_URL}${AUTH_ENDPOINTS.refresh}`,
        { refresh },
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          withCredentials: true,
          timeout: 12000,
        }
      )
      .then((response) => {
        const data = response.data || {};
        const nextAccess = data.access || data.token || null;
        const nextRefresh = data.refresh || null;
        if (!nextAccess) {
          throw new Error('Refresh response did not contain a new access token.');
        }
        updateAccessTokens({ access: nextAccess, refresh: nextRefresh });
        return nextAccess;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
}

// Attach JWT Bearer token to every outgoing API request
apiClient.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Automatically attempt SimpleJWT refresh once on 401 Unauthorized, then broadcast session expiry on failure
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (!originalRequest || status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    const url = originalRequest.url || '';
    const isAuthCall =
      (AUTH_ENDPOINTS.login && url.includes(AUTH_ENDPOINTS.login)) ||
      (AUTH_ENDPOINTS.register && url.includes(AUTH_ENDPOINTS.register)) ||
      (AUTH_ENDPOINTS.refresh && url.includes(AUTH_ENDPOINTS.refresh)) ||
      (AUTH_ENDPOINTS.googleExchange && url.includes(AUTH_ENDPOINTS.googleExchange)) ||
      (AUTH_ENDPOINTS.passwordReset && url.includes(AUTH_ENDPOINTS.passwordReset));

    if (isAuthCall) {
      return Promise.reject(error);
    }

    if (!getRefreshToken() || !isBackendReadyFor('refresh')) {
      if (hasMockAuthSession()) {
        return Promise.reject(error);
      }
      clearAuthSession();
      window.dispatchEvent(new CustomEvent('booknova:auth-expired'));
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      const nextAccess = await refreshAccessToken();
      originalRequest.headers.Authorization = `Bearer ${nextAccess}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      clearAuthSession();
      window.dispatchEvent(new CustomEvent('booknova:auth-expired'));
      return Promise.reject(refreshError);
    }
  }
);

// Dedicated Portal Axios client (Vendor Admin & Super Admin JWT sessions)
export const portalApiClient = axios.create({
  baseURL: AXIOS_BASE_URL || undefined,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
});

let activePortalRefreshPromise = null;

export async function refreshPortalAccessToken() {
  if (!isBackendReadyFor('refresh')) {
    throw new Error('Refresh endpoint is not configured.');
  }
  const refresh = getPortalRefreshToken();
  if (!refresh) {
    throw new Error('No portal refresh token available.');
  }
  if (!activePortalRefreshPromise) {
    activePortalRefreshPromise = axios
      .post(
        `${AXIOS_BASE_URL}${AUTH_ENDPOINTS.refresh}`,
        { refresh },
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          withCredentials: true,
          timeout: 12000,
        }
      )
      .then((response) => {
        const data = response.data || {};
        const nextAccess = data.access || data.token || null;
        const nextRefresh = data.refresh || null;
        if (!nextAccess) {
          throw new Error('Refresh response did not contain a portal access token.');
        }
        updatePortalAccessTokens({ access: nextAccess, refresh: nextRefresh });
        return nextAccess;
      })
      .finally(() => {
        activePortalRefreshPromise = null;
      });
  }
  return activePortalRefreshPromise;
}

portalApiClient.interceptors.request.use(
  (config) => {
    const token = getPortalAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

portalApiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    if (!originalRequest || status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    const url = originalRequest.url || '';
    const isPortalPublicAuth =
      url.includes('/portal/login') ||
      url.includes('/vendor/login') ||
      url.includes('/vendor/register') ||
      url.includes('/vendor/signup') ||
      url.includes('/vendor/otp') ||
      url.includes('/vendor/forgot-password') ||
      (AUTH_ENDPOINTS.portalLogin && url.includes(AUTH_ENDPOINTS.portalLogin)) ||
      (AUTH_ENDPOINTS.login && url.includes(AUTH_ENDPOINTS.login)) ||
      (AUTH_ENDPOINTS.refresh && url.includes(AUTH_ENDPOINTS.refresh));

    if (isPortalPublicAuth) {
      return Promise.reject(error);
    }

    if (!getPortalRefreshToken() || !isBackendReadyFor('refresh')) {
      clearPortalAuthSession();
      window.dispatchEvent(new CustomEvent('booknova:portal-auth-expired'));
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      const nextAccess = await refreshPortalAccessToken();
      originalRequest.headers.Authorization = `Bearer ${nextAccess}`;
      return portalApiClient(originalRequest);
    } catch (refreshError) {
      clearPortalAuthSession();
      window.dispatchEvent(new CustomEvent('booknova:portal-auth-expired'));
      return Promise.reject(refreshError);
    }
  }
);
