import { apiClient, API_BASE_URL } from './apiClient';

/**
 * Physical Book Catalog, Cart, Razorpay/Verified Payment, Orders Tracking,
 * Backend-Enforced Free Preview Reader, and My Library API helpers.
 */

export function isStoreBackendReady() {
  return Boolean(API_BASE_URL);
}

export async function fetchStoreBooks() {
  const response = await apiClient.get('/api/store/books/');
  return response.data?.books || [];
}

export async function fetchBookAccessDetail(slug) {
  const response = await apiClient.get(`/api/store/books/${encodeURIComponent(slug)}/`);
  return response.data?.book || null;
}

export async function fetchBookReaderContent(slug, pageNumber = null) {
  const params = pageNumber ? { page: pageNumber } : undefined;
  const response = await apiClient.get(
    `/api/store/books/${encodeURIComponent(slug)}/read/`,
    { params }
  );
  return response.data;
}

export async function saveBookReadingProgress(slug, lastPage) {
  const response = await apiClient.post(
    `/api/store/library/${encodeURIComponent(slug)}/progress/`,
    { last_page: lastPage }
  );
  return response.data;
}

export async function fetchBookBookmarks(slug) {
  const response = await apiClient.get(
    `/api/store/books/${encodeURIComponent(slug)}/bookmarks/`
  );
  return response.data?.bookmarks || [];
}

export async function createBookBookmark(slug, payload) {
  const response = await apiClient.post(
    `/api/store/books/${encodeURIComponent(slug)}/bookmarks/`,
    payload
  );
  return response.data?.bookmark;
}

export async function updateBookBookmark(slug, bookmarkId, payload) {
  const response = await apiClient.patch(
    `/api/store/books/${encodeURIComponent(slug)}/bookmarks/${bookmarkId}/`,
    payload
  );
  return response.data?.bookmark;
}

export async function deleteBookBookmark(slug, bookmarkId) {
  await apiClient.delete(
    `/api/store/books/${encodeURIComponent(slug)}/bookmarks/${bookmarkId}/`
  );
}

export async function fetchReaderPreferences() {
  const response = await apiClient.get('/api/store/reader/preferences/');
  return response.data?.preferences || null;
}

export async function saveReaderPreferences(payload) {
  const response = await apiClient.patch('/api/store/reader/preferences/', payload);
  return response.data?.preferences || null;
}

export async function translateReaderText(text, targetLanguage = 'hi', sourceLanguage = 'en') {
  const response = await apiClient.post('/api/store/reader/translate/', {
    text,
    target_language: targetLanguage,
    source_language: sourceLanguage,
  });
  return response.data;
}

export async function fetchCart() {
  const response = await apiClient.get('/api/store/cart/');
  return response.data;
}

export async function addCartItem(bookSlug, quantity = 1) {
  const response = await apiClient.post('/api/store/cart/items/', {
    book_slug: bookSlug,
    quantity,
  });
  return response.data;
}

export async function updateCartItemQty(bookSlug, quantity) {
  const response = await apiClient.patch(
    `/api/store/cart/items/${encodeURIComponent(bookSlug)}/`,
    { quantity }
  );
  return response.data;
}

export async function syncCartItems(items) {
  const payload = items.map((entry) => ({
    book_slug: entry.book_slug || entry.id,
    quantity: entry.quantity || 1,
  }));
  const response = await apiClient.post('/api/store/cart/sync/', {
    items: payload,
  });
  return response.data;
}

export async function createPhysicalOrder(payload) {
  const response = await apiClient.post('/api/store/orders/create/', payload);
  return response.data;
}

export async function verifyOrderPayment(payload) {
  const response = await apiClient.post('/api/store/payments/verify/', payload);
  return response.data;
}

export async function fetchMyOrders() {
  const response = await apiClient.get('/api/store/orders/');
  return response.data?.orders || [];
}

export async function fetchOrderDetail(orderNumber) {
  const response = await apiClient.get(
    `/api/store/orders/${encodeURIComponent(orderNumber)}/`
  );
  return response.data?.order || null;
}

export async function cancelPhysicalOrder(orderNumber) {
  const response = await apiClient.post(
    `/api/store/orders/${encodeURIComponent(orderNumber)}/cancel/`
  );
  return response.data?.order || null;
}

export async function fetchMyLibrary() {
  const response = await apiClient.get('/api/store/library/');
  return response.data?.library || [];
}

export async function requestOrderRefund(orderNumber, reason = '') {
  const response = await apiClient.post(
    `/api/store/orders/${encodeURIComponent(orderNumber)}/refund/`,
    { reason }
  );
  return response.data;
}
