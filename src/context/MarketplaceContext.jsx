import React, { createContext, useContext, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { BOOKS } from '../data/books';
import { buildFallbackChaptersForBook } from '../utils/readerDocumentLoaders';
import {
  hydratePortalSession,
  logoutPortalBackend,
  fetchBackendVendorApplications,
  updateBackendVendorApplicationStatus,
} from '../services/vendorAuthApi';
import {
  clearPortalAuthSession,
  getPortalProfileOverride,
  getPortalRememberPreference,
  savePortalProfileOverride,
  setPortalRememberPreference,
  updatePortalStoredUser,
} from '../services/tokenStorage';
import {
  ADMIN_PORTAL_DEMO_ACCOUNTS,
  INITIAL_CATEGORIES,
  INITIAL_VENDORS,
  INITIAL_CUSTOMERS,
  INITIAL_ADMIN_BOOKS,
  INITIAL_BOOK_SUBMISSIONS,
  INITIAL_ADMIN_ORDERS,
  INITIAL_FINANCE_TRANSACTIONS,
  INITIAL_PAYOUTS,
  INITIAL_REFUNDS,
  INITIAL_BOOK_REVIEWS,
  INITIAL_COMPLAINTS,
  INITIAL_OFFERS,
  INITIAL_SITE_CONTENT,
  INITIAL_ADMIN_NOTIFICATIONS,
  INITIAL_VENDOR_NOTIFICATIONS,
  INITIAL_STAFF,
  INITIAL_STAFF_ACTIVITY,
  INITIAL_PRICE_HISTORY,
  INITIAL_VENDOR_PAYOUT_HISTORY,
  DEFAULT_PLATFORM_SETTINGS,
  createVendorStarterData,
} from '../data/adminSampleData';

const MarketplaceContext = createContext(null);

const PORTAL_SESSION_KEY = 'booknova-portal-session-v2';

function findMatchingVendor(vendorList, sessionUser) {
  if (!sessionUser || sessionUser.portalRole !== 'admin' || !Array.isArray(vendorList)) {
    return null;
  }
  const email = String(sessionUser.email || '').trim().toLowerCase();
  const storeName = String(sessionUser.storeName || '').trim().toLowerCase();

  return (
    vendorList.find(
      (v) =>
        (sessionUser.vendorId && v.id === sessionUser.vendorId) ||
        (sessionUser.vendorDbId && v.dbId === sessionUser.vendorDbId) ||
        (email && String(v.email || '').toLowerCase() === email) ||
        (email &&
          Array.isArray(v.aliasEmails) &&
          v.aliasEmails.some((alt) => String(alt).toLowerCase() === email))
    ) ||
    (storeName
      ? vendorList.find(
          (v) =>
            String(v.storeName || '').trim().toLowerCase() === storeName &&
            v.status === 'active'
        )
      : null) ||
    null
  );
}

function applyPortalProfileOverride(userObj) {
  if (!userObj) return userObj;
  const override = getPortalProfileOverride(userObj);
  if (!override) return userObj;
  return {
    ...userObj,
    ...override,
    accountKey: userObj.accountKey || `${userObj.portalRole || 'admin'}:email:${String(userObj.email || '').trim().toLowerCase()}`,
  };
}

function normalizeStoredPortalSession(parsed) {
  if (!parsed) return parsed;
  if (parsed.portalRole !== 'admin') {
    return applyPortalProfileOverride(parsed);
  }
  const matched = findMatchingVendor(INITIAL_VENDORS, parsed);
  const resolved =
    matched && parsed.vendorId !== matched.id
      ? {
          ...parsed,
          vendorId: matched.id,
          storeName: parsed.storeName || matched.storeName,
        }
      : parsed;
  return applyPortalProfileOverride(resolved);
}

function persistPortalSessionObject(userObj, rememberMe = getPortalRememberPreference()) {
  try {
    const persist = Boolean(rememberMe);
    const target = persist ? window.localStorage : window.sessionStorage;
    const other = persist ? window.sessionStorage : window.localStorage;
    other.removeItem(PORTAL_SESSION_KEY);
    target.setItem(PORTAL_SESSION_KEY, JSON.stringify(userObj));
  } catch {
    // Ignore storage limits
  }
}

function readStoredPortalSession() {
  try {
    const preferLocal = getPortalRememberPreference();
    const raw = preferLocal
      ? window.localStorage.getItem(PORTAL_SESSION_KEY) ??
        window.sessionStorage.getItem(PORTAL_SESSION_KEY)
      : window.sessionStorage.getItem(PORTAL_SESSION_KEY) ??
        window.localStorage.getItem(PORTAL_SESSION_KEY);
    return raw ? normalizeStoredPortalSession(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function MarketplaceProvider({ children }) {
  const [portalUser, setPortalUser] = useState(readStoredPortalSession);
  const [toastMsg, setToastMsg] = useState('');

  // Temporary local preview marketplace state bridging Vendor (Admin) -> Super Admin -> User Website
  const [vendors, setVendors] = useState(INITIAL_VENDORS);
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [categories, setCategories] = useState(INITIAL_CATEGORIES);
  const [books, setBooks] = useState(INITIAL_ADMIN_BOOKS);
  const [submissions, setSubmissions] = useState(INITIAL_BOOK_SUBMISSIONS);
  const [orders, setOrders] = useState(INITIAL_ADMIN_ORDERS);
  const [payouts, setPayouts] = useState(INITIAL_PAYOUTS);
  const [transactions, setTransactions] = useState(INITIAL_FINANCE_TRANSACTIONS);
  const [refunds, setRefunds] = useState(INITIAL_REFUNDS);
  const [reviews, setReviews] = useState(INITIAL_BOOK_REVIEWS);
  const [complaints, setComplaints] = useState(INITIAL_COMPLAINTS);
  const [offers, setOffers] = useState(INITIAL_OFFERS);
  const [siteContent, setSiteContent] = useState(INITIAL_SITE_CONTENT);
  const [adminNotifications, setAdminNotifications] = useState(INITIAL_ADMIN_NOTIFICATIONS);
  const [vendorNotifications, setVendorNotifications] = useState(INITIAL_VENDOR_NOTIFICATIONS);
  const [vendorPayoutHistory, setVendorPayoutHistory] = useState(INITIAL_VENDOR_PAYOUT_HISTORY);
  const [priceHistory, setPriceHistory] = useState(INITIAL_PRICE_HISTORY);
  const [staff, setStaff] = useState(INITIAL_STAFF);
  const [staffActivity, setStaffActivity] = useState(INITIAL_STAFF_ACTIVITY);
  const [settings, setSettings] = useState(DEFAULT_PLATFORM_SETTINGS);
  const seededVendorIdsRef = useRef(new Set());

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  const ensureVendorHasSampleData = useCallback((vendorRecord) => {
    const vid = vendorRecord?.id;
    if (!vid || seededVendorIdsRef.current.has(vid)) return;
    if (INITIAL_VENDORS.some((v) => v.id === vid)) {
      seededVendorIdsRef.current.add(vid);
      return;
    }
    seededVendorIdsRef.current.add(vid);
    const starter = createVendorStarterData(vendorRecord);

    setBooks((prev) =>
      prev.some((b) => b.vendorId === vid) ? prev : [...starter.books, ...prev]
    );
    setSubmissions((prev) =>
      prev.some((s) => s.vendorId === vid) ? prev : [...starter.submissions, ...prev]
    );
    setOrders((prev) =>
      prev.some((o) => o.vendorId === vid) ? prev : [...starter.orders, ...prev]
    );
    setPayouts((prev) =>
      prev.some((p) => p.vendorId === vid) ? prev : [starter.payout, ...prev]
    );
    setVendorPayoutHistory((prev) =>
      prev.some((p) => p.vendorId === vid) ? prev : [...starter.payoutHistory, ...prev]
    );
    setRefunds((prev) =>
      prev.some((r) => r.vendorId === vid) ? prev : [...starter.refunds, ...prev]
    );
    setVendorNotifications((prev) =>
      prev.some((n) => n.vendorId === vid) ? prev : [...starter.notifications, ...prev]
    );
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vid && !v.totalBooks && !v.totalOrders
          ? {
              ...v,
              totalBooks: starter.books.length,
              totalOrders: starter.orders.length,
              totalSales: starter.payout.totalSales,
              bankAccountName: v.bankAccountName || vendorRecord.storeName,
              bankName: v.bankName || 'HDFC Bank',
              bankAccountNo: v.bankAccountNo || 'XXXX XXXX 1001',
              ifsc: v.ifsc || 'HDFC0000001',
            }
          : v
      )
    );
  }, []);

  useEffect(() => {
    let active = true;
    hydratePortalSession()
      .then((hydrated) => {
        if (!active || !hydrated) return;
        let resolvedHydrated = hydrated;
        if (hydrated.portalRole === 'admin') {
          const matchedInitial = findMatchingVendor(INITIAL_VENDORS, hydrated);
          if (matchedInitial) {
            resolvedHydrated = {
              ...hydrated,
              vendorId: matchedInitial.id,
              storeName: hydrated.storeName || matchedInitial.storeName,
            };
          } else if (hydrated.vendorId) {
            const newVendorObj = {
              id: hydrated.vendorId,
              dbId: hydrated.vendorDbId || null,
              storeName: hydrated.storeName || `${hydrated.name}'s Books`,
              storeLogo: '',
              storeDescription: 'Verified BookNova partner bookstore.',
              ownerName: hydrated.name,
              email: hydrated.email,
              phone: hydrated.phone || '',
              address: 'Partner Storefront',
              city: 'Bengaluru',
              state: 'Karnataka',
              pincode: '560001',
              businessType: 'Both',
              categories: ['Literary Fiction'],
              gstin: '',
              bankAccountName: hydrated.storeName || `${hydrated.name}'s Books`,
              bankName: 'HDFC Bank',
              bankAccountNo: 'XXXX XXXX 1001',
              ifsc: 'HDFC0000001',
              registrationDate: new Date().toISOString().slice(0, 10),
              verificationStatus: hydrated.emailVerified ? 'Verified' : 'Pending',
              status: hydrated.vendorStatus || 'active',
              commissionRate: 15,
              totalBooks: 0,
              totalOrders: 0,
              totalSales: 0,
              rating: 5.0,
              fulfillmentRate: 100,
              documents: [],
              monthlyPerformance: [0, 0, 0, 0, 0, 0],
              isBackendVendor: true,
            };
            setVendors((prev) => {
              if (findMatchingVendor(prev, hydrated)) {
                return prev;
              }
              return [newVendorObj, ...prev];
            });
            ensureVendorHasSampleData(newVendorObj);
          }
        }
        resolvedHydrated = applyPortalProfileOverride(resolvedHydrated);
        persistPortalSessionObject(resolvedHydrated);
        setPortalUser(resolvedHydrated);
      })
      .catch(() => {});

    const onPortalExpired = () => {
      clearPortalAuthSession();
      setPortalUser(null);
      try {
        window.localStorage.removeItem(PORTAL_SESSION_KEY);
        window.sessionStorage.removeItem(PORTAL_SESSION_KEY);
      } catch {
        // Ignore
      }
      setToastMsg('Your portal session expired. Please sign in again.');
    };
    window.addEventListener('booknova:portal-auth-expired', onPortalExpired);
    return () => {
      active = false;
      window.removeEventListener('booknova:portal-auth-expired', onPortalExpired);
    };
  }, [ensureVendorHasSampleData]);

  useEffect(() => {
    if (portalUser?.portalRole !== 'admin' || !portalUser?.vendorId) return;
    const matched = findMatchingVendor(vendors, portalUser);
    if (matched) {
      ensureVendorHasSampleData(matched);
      return;
    }
    const syntheticVendor = {
      id: portalUser.vendorId,
      dbId: portalUser.vendorDbId || null,
      storeName: portalUser.storeName || `${portalUser.name || 'Partner'}'s Books`,
      ownerName: portalUser.name || 'Vendor Admin',
      email: portalUser.email || '',
      phone: portalUser.phone || '',
      commissionRate: 15,
      bankAccountName: portalUser.storeName || `${portalUser.name || 'Partner'}'s Books`,
      bankName: 'HDFC Bank',
      bankAccountNo: 'XXXX XXXX 1001',
      ifsc: 'HDFC0000001',
      status: portalUser.vendorStatus || 'active',
      isBackendVendor: Boolean(portalUser.isBackendSession),
    };
    setVendors((prev) =>
      findMatchingVendor(prev, portalUser) ? prev : [syntheticVendor, ...prev]
    );
    ensureVendorHasSampleData(syntheticVendor);
  }, [portalUser, vendors, ensureVendorHasSampleData]);

  useEffect(() => {
    if (portalUser?.portalRole !== 'super_admin' || !portalUser?.isBackendSession) {
      return undefined;
    }
    let active = true;
    fetchBackendVendorApplications()
      .then((backendVendors) => {
        if (!active || !Array.isArray(backendVendors) || backendVendors.length === 0) return;
        setVendors((prev) => {
          const backendEmails = new Set(
            backendVendors.map((v) => String(v.email || '').toLowerCase())
          );
          const backendIds = new Set(backendVendors.map((v) => v.id));
          const preserved = prev.filter(
            (v) =>
              !backendIds.has(v.id) &&
              !backendEmails.has(String(v.email || '').toLowerCase())
          );
          return [...backendVendors, ...preserved];
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [portalUser?.portalRole, portalUser?.isBackendSession]);

  const syncVendorStatusToBackend = useCallback(async (vendorDbId, nextStatus, reason = '') => {
    if (!vendorDbId) return null;
    try {
      const updated = await updateBackendVendorApplicationStatus(
        vendorDbId,
        nextStatus,
        reason
      );
      if (updated) {
        setVendors((prev) =>
          prev.map((v) => (v.dbId === vendorDbId ? { ...v, ...updated } : v))
        );
      }
      return updated;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = window.setTimeout(() => setToastMsg(''), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const signInPortalUser = (
    sessionUser,
    mode = 'login',
    rememberMe = getPortalRememberPreference()
  ) => {
    let resolvedUser = { ...sessionUser };

    // If a Vendor signed in (backend OTP) or signed up via Admin Portal, ensure matching Vendor store exists cleanly
    if (sessionUser.portalRole === 'admin') {
      const existingVendor = findMatchingVendor(vendors, sessionUser);
      if (existingVendor) {
        resolvedUser = {
          ...resolvedUser,
          vendorId: existingVendor.id,
          storeName: sessionUser.storeName || existingVendor.storeName,
        };
        ensureVendorHasSampleData(existingVendor);
      } else {
        const newVendorId =
          sessionUser.vendorId || `VND-${Math.floor(1100 + Math.random() * 800)}`;
        const newStoreName = sessionUser.storeName || `${sessionUser.name}'s Books`;
        const newVendor = {
          id: newVendorId,
          dbId: sessionUser.vendorDbId || null,
          storeName: newStoreName,
          storeLogo: '',
          storeDescription: 'Independent BookNova partner store.',
          ownerName: sessionUser.name,
          email: sessionUser.email,
          phone: sessionUser.phone || '+91 98000 00000',
          address: 'Curated Storefront Address',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560001',
          businessType: 'Both',
          categories: ['Literary Fiction'],
          gstin: '29AABCB0000A1Z5',
          bankAccountName: newStoreName,
          bankName: 'HDFC Bank',
          bankAccountNo: 'XXXX XXXX 1001',
          ifsc: 'HDFC0000001',
          registrationDate: new Date().toISOString().slice(0, 10),
          verificationStatus: 'Verified',
          status: sessionUser.vendorStatus || 'active',
          commissionRate: settings.commission.defaultCommissionRate || 15,
          totalBooks: 0,
          totalOrders: 0,
          totalSales: 0,
          rating: 5.0,
          fulfillmentRate: 100,
          documents: [],
          monthlyPerformance: [0, 0, 0, 0, 0, 0],
          isBackendVendor: Boolean(sessionUser.isBackendSession),
        };
        setVendors((prev) => [newVendor, ...prev]);
        ensureVendorHasSampleData(newVendor);
        resolvedUser = {
          ...resolvedUser,
          vendorId: newVendorId,
          storeName: newStoreName,
        };
      }
    } else if (mode === 'signup') {
      setStaff((prev) => [
        {
          id: resolvedUser.id,
          name: resolvedUser.name,
          email: resolvedUser.email,
          role: 'Super Admin',
          permissions: prev[0]?.permissions || [],
          status: 'Active',
          lastLogin: 'Just now',
        },
        ...prev,
      ]);
    }

    resolvedUser = applyPortalProfileOverride(resolvedUser);
    const persist = Boolean(rememberMe);
    setPortalRememberPreference(persist);
    setPortalUser(resolvedUser);
    persistPortalSessionObject(resolvedUser, persist);
    return resolvedUser;
  };

  const logoutPortalUser = () => {
    logoutPortalBackend().catch(() => {});
    setPortalUser(null);
    try {
      window.localStorage.removeItem(PORTAL_SESSION_KEY);
      window.sessionStorage.removeItem(PORTAL_SESSION_KEY);
    } catch {
      // Ignore storage limits
    }
  };

  const updatePortalProfile = (updates) => {
    setPortalUser((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        ...updates,
        accountKey:
          prev.accountKey ||
          `${prev.portalRole || 'admin'}:email:${String(prev.email || '').trim().toLowerCase()}`,
      };
      savePortalProfileOverride(prev, updates);
      persistPortalSessionObject(next, getPortalRememberPreference());
      updatePortalStoredUser(next);

      if (prev.portalRole === 'admin' && prev.vendorId) {
        setVendors((vendorList) =>
          vendorList.map((v) =>
            v.id === prev.vendorId
              ? {
                  ...v,
                  ownerName: next.name || v.ownerName,
                  email: next.email || v.email,
                  phone: next.phone || v.phone,
                  ownerAvatarUrl: next.avatarUrl ?? v.ownerAvatarUrl,
                }
              : v
          )
        );
      } else if (prev.portalRole === 'super_admin') {
        const prevEmail = String(prev.email || '').trim().toLowerCase();
        setStaff((staffList) =>
          staffList.map((s) =>
            s.id === prev.id || String(s.email || '').trim().toLowerCase() === prevEmail
              ? {
                  ...s,
                  name: next.name || s.name,
                  email: next.email || s.email,
                }
              : s
          )
        );
      }

      return next;
    });
  };

  // =========================================================================
  // VENDOR -> SUPER ADMIN -> USER WEBSITE WORKFLOW ACTIONS
  // =========================================================================

  /**
   * Step 1-4 (Vendor): Save Draft or Submit Book for Approval.
   * Notifies Super Admin when submitted!
   */
  const saveOrSubmitVendorBook = (formPayload, actionType = 'submit') => {
    const activeVendorId =
      portalUser?.vendorId || ADMIN_PORTAL_DEMO_ACCOUNTS.admin.vendorId;
    const activeVendor = vendors.find((v) => v.id === activeVendorId);
    const today = new Date().toISOString().slice(0, 10);
    const nextStatus = actionType === 'draft' ? 'draft' : 'pending_approval';
    const isEditing = Boolean(formPayload.id);
    const subId = formPayload.id || `SUB-${Math.floor(210 + Math.random() * 750)}`;
    const slugId =
      formPayload.bookId ||
      `${(formPayload.title || 'book')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Math.floor(10 + Math.random() * 89)}`;

    const vendorSetUnitPrice = Number(
      formPayload.vendorPrice ??
        (formPayload.discountPrice &&
        Number(formPayload.discountPrice) < Number(formPayload.sellingPrice)
          ? formPayload.discountPrice
          : formPayload.sellingPrice) ??
        499
    );

    const record = {
      ...formPayload,
      id: subId,
      bookId: slugId,
      vendorId: activeVendorId,
      vendorName: activeVendor?.storeName || portalUser?.storeName || 'Partner Store',
      vendorPrice: vendorSetUnitPrice,
      submissionDate: today,
      status: nextStatus,
      adminFeedback:
        nextStatus === 'pending_approval'
          ? 'Awaiting Super Admin review.'
          : formPayload.adminFeedback || 'Saved in drafts.',
    };

    setSubmissions((prev) => {
      if (isEditing && prev.some((s) => s.id === subId)) {
        return prev.map((s) => (s.id === subId ? record : s));
      }
      return [record, ...prev];
    });

    if (nextStatus === 'pending_approval') {
      setAdminNotifications((prev) => [
        {
          id: `NOT-${Date.now()}`,
          type: 'book_submission',
          title: `New Book Submission · ${record.title}`,
          message: `${record.vendorName} submitted "${record.title}" by ${record.author} for approval.`,
          timestamp: 'Just now',
          read: false,
          targetSection: '/superadmin/approvals',
        },
        ...prev,
      ]);
      showToast(`"${record.title}" submitted for Super Admin approval.`);
    } else {
      showToast(`"${record.title}" saved as Draft.`);
    }
    return record;
  };

  /**
   * Step 5-9 (Super Admin): Approve, Publish (adds directly to Customer Storefront!),
   * Reject (requires reason), or Request Corrections (requires instructions).
   */
  const reviewBookSubmission = (
    submissionId,
    decision,
    feedbackText = '',
    priceOverride = null
  ) => {
    const target = submissions.find((s) => s.id === submissionId);
    if (!target) return;

    const statusMap = {
      under_review: 'under_review',
      approve: 'approved',
      publish: 'published',
      reject: 'rejected',
      corrections: 'under_review',
    };
    const nextStatus = statusMap[decision] || 'pending_approval';

    const finalOriginalPrice = Number(
      priceOverride?.originalPrice ?? target.originalPrice ?? target.sellingPrice ?? 499
    );
    const finalSellingPrice = Number(
      priceOverride?.sellingPrice ?? target.sellingPrice ?? 499
    );
    const finalDiscountPrice =
      priceOverride && 'discountPrice' in priceOverride
        ? priceOverride.discountPrice
        : target.discountPrice;

    const priceChangedDuringReview =
      priceOverride &&
      (finalOriginalPrice !== Number(target.originalPrice) ||
        finalSellingPrice !== Number(target.sellingPrice) ||
        finalDiscountPrice !== target.discountPrice);

    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === submissionId
          ? {
              ...s,
              status: nextStatus,
              originalPrice: finalOriginalPrice,
              sellingPrice: finalSellingPrice,
              discountPrice: finalDiscountPrice,
              adminFeedback:
                feedbackText ||
                (nextStatus === 'published'
                  ? 'Approved & published to the BookNova customer storefront.'
                  : nextStatus === 'approved'
                  ? 'Approved and ready for publishing.'
                  : s.adminFeedback),
            }
          : s
      )
    );

    // Automatically push published submission straight to User Website Catalog using vendor data
    if (nextStatus === 'published') {
      setBooks((prev) => {
        const bookEntry = {
          id: target.bookId,
          vendorId: target.vendorId,
          vendorName: target.vendorName,
          bookName: target.title,
          author: target.author,
          category: target.category,
          isbn: target.isbn,
          publisher: target.publisher || target.vendorName,
          publicationYear: Number(target.publicationYear) || 2026,
          language: target.language || 'English',
          description: target.description,
          format: target.format || 'Both',
          coverImage: target.coverImage || BOOKS[0].coverImage,
          backCoverImage: target.backCoverImage || '',
          additionalImages: target.additionalImages || [],
          originalPrice: finalOriginalPrice,
          sellingPrice: finalSellingPrice,
          vendorPrice: Number(target.vendorPrice ?? target.sellingPrice ?? finalSellingPrice),
          discountPrice: finalDiscountPrice,
          availableQuantity: Number(target.availableStock || 15),
          stockStatus: target.stockStatus || 'In Stock',
          digitalFile: target.digitalFile,
          listingStatus: 'published',
          isActiveOnStore: true,
          featured: false,
          trending: true,
          bestseller: false,
          isNew: true,
          unitsSold: 0,
          rating: 5.0,
          priceManagedBy: priceChangedDuringReview ? 'Super Admin' : null,
        };
        const exists = prev.some((b) => b.id === bookEntry.id);
        return exists
          ? prev.map((b) => (b.id === bookEntry.id ? bookEntry : b))
          : [bookEntry, ...prev];
      });
    } else if (nextStatus === 'rejected') {
      // Ensure rejected submissions never appear on Customer Website
      setBooks((prev) => prev.filter((b) => b.id !== target.bookId));
    }

    if (priceChangedDuringReview) {
      const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      setPriceHistory((prev) => [
        {
          id: `PRH-${Date.now()}`,
          bookId: target.bookId,
          bookTitle: target.title,
          vendorId: target.vendorId,
          vendorName: target.vendorName,
          changedByRole: 'Super Admin',
          changedByName: portalUser?.name || 'Super Admin',
          previousOriginalPrice: Number(target.originalPrice || target.sellingPrice),
          previousSellingPrice: Number(target.sellingPrice),
          previousDiscountPrice: target.discountPrice || null,
          newOriginalPrice: finalOriginalPrice,
          newSellingPrice: finalSellingPrice,
          newDiscountPrice: finalDiscountPrice || null,
          reason: 'Adjusted by Super Admin during Book Approval review',
          status: nextStatus === 'published' ? 'Applied Live' : 'Approved',
          timestamp: nowStamp,
        },
        ...prev,
      ]);
    }

    // Notify the Vendor
    const notifTitleMap = {
      published: `Book Published Live · ${target.title}`,
      approved: `Book Approved · ${target.title}`,
      rejected: `Book Rejected · ${target.title}`,
      under_review: `Corrections / Review Update · ${target.title}`,
    };
    setVendorNotifications((prev) => [
      {
        id: `VNOT-${Date.now()}`,
        vendorId: target.vendorId,
        type: nextStatus === 'rejected' ? 'rejection' : 'approval',
        title: notifTitleMap[nextStatus] || `Submission Update · ${target.title}`,
        message:
          feedbackText ||
          `Submission status changed to ${nextStatus.replace('_', ' ')}.`,
        timestamp: 'Just now',
        read: false,
        targetSection: '/vendor/submissions',
      },
      ...prev,
    ]);

    setStaffActivity((prev) => [
      {
        id: `ACT-${Date.now()}`,
        staffName: portalUser?.name || 'Super Admin',
        action: `${decision.toUpperCase()} submission "${target.title}" (${target.vendorName})`,
        target: 'Book Approvals',
        timestamp: 'Just now',
      },
      ...prev,
    ]);

    showToast(
      nextStatus === 'published'
        ? `"${target.title}" published live onto Customer Storefront!`
        : `Submission "${target.title}" updated to ${nextStatus.replace('_', ' ')}.`
    );
  };

  /**
   * SUPER ADMIN AUTHORITATIVE BOOK PRICE CONTROL
   * Updates Original MRP, Selling Price, Discount Price (or removes discounts)
   * even after a book is published, reflects live on User Website, syncs vendor listing,
   * and records immutable price change history.
   */
  const updateBookPriceBySuperAdmin = (
    bookId,
    { originalPrice, sellingPrice, discountPrice, removeDiscount = false, reason = '' }
  ) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;

    const cleanSelling = Math.max(1, Number(sellingPrice ?? target.sellingPrice));
    const cleanDiscount = removeDiscount
      ? null
      : discountPrice !== '' && discountPrice !== null && discountPrice !== undefined
      ? Math.max(1, Number(discountPrice))
      : null;
    const cleanOriginal = removeDiscount
      ? cleanSelling
      : Math.max(cleanSelling, Number(originalPrice ?? target.originalPrice ?? cleanSelling));

    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

    setBooks((prev) =>
      prev.map((b) =>
        b.id === bookId
          ? {
              ...b,
              originalPrice: cleanOriginal,
              sellingPrice: cleanSelling,
              discountPrice: cleanDiscount,
              pendingVendorPrice: null,
              priceManagedBy: 'Super Admin',
              priceUpdatedAt: nowStamp,
            }
          : b
      )
    );

    // Sync any linked vendor submission so both Vendor & Super Admin show updated price
    setSubmissions((prev) =>
      prev.map((s) =>
        s.bookId === bookId
          ? {
              ...s,
              originalPrice: cleanOriginal,
              sellingPrice: cleanSelling,
              discountPrice: cleanDiscount,
            }
          : s
      )
    );

    setPriceHistory((prev) => [
      {
        id: `PRH-${Date.now()}`,
        bookId: target.id,
        bookTitle: target.bookName,
        vendorId: target.vendorId,
        vendorName: target.vendorName,
        changedByRole: 'Super Admin',
        changedByName: portalUser?.name || 'Super Admin',
        previousOriginalPrice: Number(target.originalPrice || target.sellingPrice),
        previousSellingPrice: Number(target.sellingPrice),
        previousDiscountPrice: target.discountPrice || null,
        newOriginalPrice: cleanOriginal,
        newSellingPrice: cleanSelling,
        newDiscountPrice: cleanDiscount,
        reason:
          reason.trim() ||
          (removeDiscount
            ? 'Discount removed by Super Admin'
            : 'Selling price updated by Super Admin'),
        status: 'Applied Live',
        timestamp: nowStamp,
      },
      ...prev,
    ]);

    setVendorNotifications((prev) => [
      {
        id: `VNOT-${Date.now()}`,
        vendorId: target.vendorId,
        type: 'approval',
        title: `Platform Price Updated · ${target.bookName}`,
        message: `Super Admin updated storefront price to ₹${(
          cleanDiscount && cleanDiscount < cleanSelling ? cleanDiscount : cleanSelling
        ).toLocaleString('en-IN')} (MRP ₹${cleanOriginal.toLocaleString('en-IN')}).`,
        timestamp: 'Just now',
        read: false,
        targetSection: '/vendor/books',
      },
      ...prev,
    ]);

    setStaffActivity((prev) => [
      {
        id: `ACT-${Date.now()}`,
        staffName: portalUser?.name || 'Super Admin',
        action: `Updated price for "${target.bookName}" (${target.vendorName})`,
        target: 'Book Price Management',
        timestamp: 'Just now',
      },
      ...prev,
    ]);

    showToast(
      `Price updated for "${target.bookName}" — live on BookNova storefront immediately.`
    );
  };

  /**
   * VENDOR PRICE EDIT (Subject to platform approval rules when published)
   */
  const updateBookPriceByVendor = (
    bookId,
    { originalPrice, sellingPrice, discountPrice, reason = '' }
  ) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;

    const cleanSelling = Math.max(1, Number(sellingPrice ?? target.sellingPrice));
    const cleanDiscount =
      discountPrice !== '' && discountPrice !== null && discountPrice !== undefined
        ? Math.max(1, Number(discountPrice))
        : null;
    const cleanOriginal = Math.max(
      cleanSelling,
      Number(originalPrice ?? target.originalPrice ?? cleanSelling)
    );
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const requiresApproval =
      target.listingStatus === 'published' &&
      settings?.commission?.requirePriceApprovalForPublished !== false;

    if (requiresApproval) {
      setBooks((prev) =>
        prev.map((b) =>
          b.id === bookId
            ? {
                ...b,
                pendingVendorPrice: {
                  originalPrice: cleanOriginal,
                  sellingPrice: cleanSelling,
                  discountPrice: cleanDiscount,
                  reason: reason.trim() || 'Vendor pricing adjustment request',
                  requestedAt: nowStamp,
                },
              }
            : b
        )
      );

      setPriceHistory((prev) => [
        {
          id: `PRH-${Date.now()}`,
          bookId: target.id,
          bookTitle: target.bookName,
          vendorId: target.vendorId,
          vendorName: target.vendorName,
          changedByRole: 'Vendor Request',
          changedByName: portalUser?.name || target.vendorName,
          previousOriginalPrice: Number(target.originalPrice || target.sellingPrice),
          previousSellingPrice: Number(target.sellingPrice),
          previousDiscountPrice: target.discountPrice || null,
          newOriginalPrice: cleanOriginal,
          newSellingPrice: cleanSelling,
          newDiscountPrice: cleanDiscount,
          reason: reason.trim() || 'Vendor requested selling price adjustment',
          status: 'Pending Approval',
          timestamp: nowStamp,
        },
        ...prev,
      ]);

      setAdminNotifications((prev) => [
        {
          id: `NOT-${Date.now()}`,
          type: 'book_submission',
          title: `Vendor Price Change Request · ${target.bookName}`,
          message: `${target.vendorName} requested ₹${cleanSelling.toLocaleString(
            'en-IN'
          )} (was ₹${Number(target.sellingPrice).toLocaleString('en-IN')}).`,
          timestamp: 'Just now',
          read: false,
          targetSection: '/superadmin/books',
        },
        ...prev,
      ]);

      showToast(
        `Price update for "${target.bookName}" queued for Super Admin approval per platform policy.`
      );
      return;
    }

    // Non-published or auto-allowed edit
    setBooks((prev) =>
      prev.map((b) =>
        b.id === bookId
          ? {
              ...b,
              originalPrice: cleanOriginal,
              sellingPrice: cleanSelling,
              vendorPrice: cleanDiscount && cleanDiscount < cleanSelling ? cleanDiscount : cleanSelling,
              discountPrice: cleanDiscount,
              priceUpdatedAt: nowStamp,
            }
          : b
      )
    );

    setPriceHistory((prev) => [
      {
        id: `PRH-${Date.now()}`,
        bookId: target.id,
        bookTitle: target.bookName,
        vendorId: target.vendorId,
        vendorName: target.vendorName,
        changedByRole: 'Vendor',
        changedByName: portalUser?.name || target.vendorName,
        previousOriginalPrice: Number(target.originalPrice || target.sellingPrice),
        previousSellingPrice: Number(target.sellingPrice),
        previousDiscountPrice: target.discountPrice || null,
        newOriginalPrice: cleanOriginal,
        newSellingPrice: cleanSelling,
        newDiscountPrice: cleanDiscount,
        reason: reason.trim() || 'Vendor pricing update',
        status: 'Applied Live',
        timestamp: nowStamp,
      },
      ...prev,
    ]);

    showToast(`Price updated for "${target.bookName}".`);
  };

  /**
   * SUPER ADMIN APPROVAL / REJECTION OF PENDING VENDOR PRICE REQUEST
   */
  const decideVendorPriceRequest = (historyId, approve = true, note = '') => {
    const entry = priceHistory.find((h) => h.id === historyId);
    if (!entry) return;

    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    if (approve) {
      setBooks((prev) =>
        prev.map((b) =>
          b.id === entry.bookId
            ? {
                ...b,
                originalPrice: entry.newOriginalPrice,
                sellingPrice: entry.newSellingPrice,
                vendorPrice:
                  entry.newDiscountPrice && entry.newDiscountPrice < entry.newSellingPrice
                    ? entry.newDiscountPrice
                    : entry.newSellingPrice,
                discountPrice: entry.newDiscountPrice,
                pendingVendorPrice: null,
                priceManagedBy: 'Super Admin Approved',
                priceUpdatedAt: nowStamp,
              }
            : b
        )
      );
    } else {
      setBooks((prev) =>
        prev.map((b) =>
          b.id === entry.bookId ? { ...b, pendingVendorPrice: null } : b
        )
      );
    }

    setPriceHistory((prev) =>
      prev.map((h) =>
        h.id === historyId
          ? {
              ...h,
              status: approve ? 'Approved & Applied' : 'Rejected',
              reason: note ? `${h.reason} · Admin: ${note}` : h.reason,
            }
          : h
      )
    );

    setVendorNotifications((prev) => [
      {
        id: `VNOT-${Date.now()}`,
        vendorId: entry.vendorId,
        type: approve ? 'approval' : 'rejection',
        title: `Price Request ${approve ? 'Approved' : 'Declined'} · ${entry.bookTitle}`,
        message: approve
          ? `New price ₹${entry.newSellingPrice.toLocaleString('en-IN')} is now live.`
          : `Super Admin retained existing catalog pricing.${note ? ` (${note})` : ''}`,
        timestamp: 'Just now',
        read: false,
        targetSection: '/vendor/books',
      },
      ...prev,
    ]);

    showToast(
      approve
        ? `Approved vendor price change for "${entry.bookTitle}" — live on storefront.`
        : `Declined vendor price request for "${entry.bookTitle}".`
    );
  };

  /**
   * Merged live catalog visible on Customer Storefront (`App.jsx`):
   * Strictly exposes ONLY books that are `published` (approved) and `isActiveOnStore: true`.
   */
  const publishedStorefrontBooks = useMemo(() => {
    const baseById = new Map(BOOKS.map((b) => [b.id, b]));
    return books
      .filter((b) => b.listingStatus === 'published' && b.isActiveOnStore !== false)
      .map((b) => {
        const base = baseById.get(b.id);
        return {
          ...(base || {}),
          id: b.id,
          title: b.bookName,
          author: b.author,
          spineAuthor: (b.author || 'BOOKNOVA').split(' ').slice(-1)[0].toUpperCase(),
          category: b.category,
          edition: b.format === 'Digital' ? 'Digital Edition' : base?.edition || 'Collector Hardcover',
          publisher: b.publisher,
          isbn: b.isbn,
          year: b.publicationYear || 2026,
          pages: base?.pages || 312,
          readTime: base?.readTime || '5h 40m',
          rating: b.rating || 4.8,
          ...(() => {
            const effPrice = Number(
              b.discountPrice && Number(b.discountPrice) > 0 && Number(b.discountPrice) < Number(b.sellingPrice)
                ? b.discountPrice
                : b.sellingPrice || 499
            );
            const rawOriginal = Number(b.originalPrice || effPrice);
            const effOriginal = rawOriginal > effPrice ? rawOriginal : effPrice;
            const effDiscountPct =
              effOriginal > effPrice
                ? Math.round(((effOriginal - effPrice) / effOriginal) * 100)
                : 0;
            return {
              price: effPrice,
              originalPrice: effOriginal,
              discountPercent: effDiscountPct,
            };
          })(),
          featured: Boolean(b.featured),
          trending: Boolean(b.trending),
          bestseller: Boolean(b.bestseller),
          isNew: Boolean(b.isNew),
          spineColor: base?.spineColor || '#173226',
          spineHeight: base?.spineHeight || 318,
          coverImage: b.coverImage || BOOKS[0].coverImage,
          backCoverImage: b.backCoverImage || base?.backCoverImage || '',
          description: b.description,
          vendorName: b.vendorName,
          stockQty: b.availableQuantity,
          palette: base?.palette || BOOKS[0].palette,
          moods: base?.moods || ['reflective', 'calm'],
          emotionalReason:
            base?.emotionalReason ||
            `Newly curated edition from ${b.vendorName || 'BookNova Partner Press'}.`,
          digitalFile: b.digitalFile || null,
          pdfUrl:
            b.pdfUrl ||
            (b.digitalFile?.url &&
            (b.digitalFile?.kind === 'pdf' || b.digitalFile?.name?.toLowerCase().endsWith('.pdf'))
              ? b.digitalFile.url
              : ''),
          epubUrl:
            b.epubUrl ||
            (b.digitalFile?.url &&
            (b.digitalFile?.kind === 'epub' || b.digitalFile?.name?.toLowerCase().endsWith('.epub'))
              ? b.digitalFile.url
              : ''),
          externalReadingUrl: b.externalReadingUrl || base?.externalReadingUrl || '',
          chapters:
            base?.chapters?.length > 0
              ? base.chapters
              : b.chapters?.length > 0
              ? b.chapters
              : buildFallbackChaptersForBook({
                  ...b,
                  title: b.bookName,
                }),
        };
      });
  }, [books]);

  const value = {
    portalUser,
    signInPortalUser,
    logoutPortalUser,
    updatePortalProfile,
    toastMsg,
    showToast,

    vendors,
    setVendors,
    customers,
    setCustomers,
    categories,
    setCategories,
    books,
    setBooks,
    submissions,
    setSubmissions,
    orders,
    setOrders,
    payouts,
    setPayouts,
    transactions,
    setTransactions,
    refunds,
    setRefunds,
    reviews,
    setReviews,
    complaints,
    setComplaints,
    offers,
    setOffers,
    siteContent,
    setSiteContent,
    adminNotifications,
    setAdminNotifications,
    vendorNotifications,
    setVendorNotifications,
    vendorPayoutHistory,
    setVendorPayoutHistory,
    staff,
    setStaff,
    staffActivity,
    setStaffActivity,
    settings,
    setSettings,
    priceHistory,

    saveOrSubmitVendorBook,
    reviewBookSubmission,
    updateBookPriceBySuperAdmin,
    updateBookPriceByVendor,
    decideVendorPriceRequest,
    syncVendorStatusToBackend,
    publishedStorefrontBooks,
  };

  return (
    <MarketplaceContext.Provider value={value}>
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider.');
  }
  return ctx;
}
