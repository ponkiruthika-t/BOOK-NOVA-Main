import React, { useMemo, useState } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  PlusSquare,
  FileCheck2,
  Boxes,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMarketplace } from '../../../context/MarketplaceContext';
import { AdminDashboardLayout } from '../AdminDashboardLayout';
import { VendorOverviewSection } from './VendorOverviewSection';
import { VendorBookFormSection } from './VendorBookFormSection';
import { VendorSubmissionsSection } from './VendorSubmissionsSection';
import { VendorMyBooksSection } from './VendorMyBooksSection';
import {
  VendorInventorySection,
  VendorOrdersSection,
  VendorPaymentsSection,
} from './VendorOperationsSections';
import { VendorSalesEarningsSection } from './VendorSalesEarningsSection';
import { VendorNotificationsSection } from './VendorStoreSections';
import { AdminProfileSection } from '../sections/AdminProfileSection';

/**
 * Vendor Admin Sidebar items.
 */
export const VENDOR_SIDEBAR_ITEMS = [
  { key: 'overview', path: '/vendor/overview', label: 'Dashboard', icon: LayoutDashboard, group: 'Storefront' },
  { key: 'books', path: '/vendor/books', label: 'My Books', icon: BookOpen, group: 'Catalog' },
  { key: 'add-book', path: '/vendor/add-book', label: 'Add New Book', icon: PlusSquare, group: 'Catalog' },
  { key: 'submissions', path: '/vendor/submissions', label: 'Book Submissions', icon: FileCheck2, group: 'Catalog' },
  { key: 'inventory', path: '/vendor/inventory', label: 'Inventory Management', icon: Boxes, group: 'Operations' },
  { key: 'orders', path: '/vendor/orders', label: 'Order Management', icon: ShoppingCart, group: 'Operations' },
  { key: 'earnings', path: '/vendor/earnings', label: 'Sales & Earnings', icon: TrendingUp, group: 'Finance' },
  { key: 'payments', path: '/vendor/payments', label: 'Payments', icon: Wallet, group: 'Finance' },
];

export function VendorDashboardApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    portalUser,
    logoutPortalUser,
    updatePortalProfile,
    showToast,
    vendors,
    categories,
    books,
    setBooks,
    submissions,
    orders,
    setOrders,
    payouts,
    refunds,
    vendorNotifications,
    setVendorNotifications,
    vendorPayoutHistory,
    settings,
    priceHistory,
    saveOrSubmitVendorBook,
    updateBookPriceByVendor,
  } = useMarketplace();

  const [editingSubmission, setEditingSubmission] = useState(null);
  const [overviewSearch, setOverviewSearch] = useState('');

  // Compute vendor-scoped hooks unconditionally before any early route guard
  const activeVendorId = portalUser?.vendorId || 'VND-1001';
  const activeVendor = useMemo(
    () => vendors.find((v) => v.id === activeVendorId) || vendors[0],
    [vendors, activeVendorId]
  );

  const myBooks = useMemo(
    () => books.filter((b) => b.vendorId === activeVendorId),
    [books, activeVendorId]
  );

  const mySubmissions = useMemo(
    () => submissions.filter((s) => s.vendorId === activeVendorId),
    [submissions, activeVendorId]
  );

  const myOrders = useMemo(
    () => orders.filter((o) => o.vendorId === activeVendorId),
    [orders, activeVendorId]
  );

  const myPayout = useMemo(
    () => payouts.find((p) => p.vendorId === activeVendorId) || null,
    [payouts, activeVendorId]
  );

  const myPayoutHistory = useMemo(
    () => (vendorPayoutHistory || []).filter((h) => h.vendorId === activeVendorId),
    [vendorPayoutHistory, activeVendorId]
  );

  const myRefunds = useMemo(
    () => refunds.filter((r) => r.vendorId === activeVendorId),
    [refunds, activeVendorId]
  );

  const myNotifications = useMemo(
    () => vendorNotifications.filter((n) => !n.vendorId || n.vendorId === activeVendorId),
    [vendorNotifications, activeVendorId]
  );

  if (!portalUser || portalUser.portalRole !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  const activeSegment =
    location.pathname.replace(/^\/vendor\/?/, '').split('/')[0] || 'overview';

  return (
    <AdminDashboardLayout
      activeKey={activeSegment}
      sidebarItems={VENDOR_SIDEBAR_ITEMS}
      groups={['Storefront', 'Catalog', 'Operations', 'Finance']}
      brandTargetPath="/vendor/overview"
      portalLabel="Vendor Store Admin"
      notificationsPath="/vendor/notifications"
      profilePath="/vendor/profile"
      settingsPath=""
      searchRoutes={{
        order: '/vendor/orders',
        vendor: '/vendor/overview',
        book: '/vendor/books',
        submission: '/vendor/submissions',
        offer: '/vendor/earnings',
      }}
      adminUser={portalUser}
      notifications={myNotifications}
      onMarkAllNotificationsRead={() =>
        setVendorNotifications((prev) =>
          prev.map((n) => (n.vendorId === activeVendorId ? { ...n, read: true } : n))
        )
      }
      orders={myOrders}
      vendors={activeVendor ? [activeVendor] : []}
      books={myBooks}
      submissions={mySubmissions}
      offers={[]}
      searchQuery={overviewSearch}
      onSearchQueryChange={setOverviewSearch}
      showGlobalSearch={activeSegment === 'overview'}
      onLogout={() => {
        logoutPortalUser();
        navigate('/admin/login', { replace: true });
      }}
    >
      <Routes>
        <Route index element={<Navigate to="/vendor/overview" replace />} />
        <Route
          path="overview"
          element={
            <VendorOverviewSection
              vendor={activeVendor}
              books={myBooks}
              orders={myOrders}
              payout={myPayout}
              searchQuery={overviewSearch}
              onClearSearch={() => setOverviewSearch('')}
            />
          }
        />
        <Route
          path="books"
          element={
            <VendorMyBooksSection
              books={myBooks}
              categories={categories}
              priceHistory={priceHistory}
              requirePriceApproval={
                settings?.commission?.requirePriceApprovalForPublished !== false
              }
              onRequestVendorPriceChange={updateBookPriceByVendor}
              onUpdateVendorBook={(updated, priceQueued) => {
                setBooks((prev) =>
                  prev.map((b) =>
                    b.id === updated.id
                      ? {
                          ...b,
                          availableQuantity: updated.availableQuantity,
                          description: updated.description,
                          ...(priceQueued
                            ? {}
                            : {
                                originalPrice: updated.originalPrice,
                                sellingPrice: updated.sellingPrice,
                                discountPrice: updated.discountPrice,
                              }),
                        }
                      : b
                  )
                );
                if (!priceQueued) {
                  showToast(`Updated "${updated.bookName}".`);
                }
              }}
            />
          }
        />
        <Route
          path="add-book"
          element={
            <VendorBookFormSection
              vendor={activeVendor}
              categories={categories}
              editingSubmission={editingSubmission}
              onClearEditing={() => setEditingSubmission(null)}
              onSaveDraft={(payload) => saveOrSubmitVendorBook(payload, 'draft')}
              onSubmitApproval={(payload) => saveOrSubmitVendorBook(payload, 'submit')}
            />
          }
        />
        <Route
          path="submissions"
          element={
            <VendorSubmissionsSection
              submissions={mySubmissions}
              onEditSubmission={setEditingSubmission}
              onQuickResubmit={(sub) => saveOrSubmitVendorBook(sub, 'submit')}
            />
          }
        />
        <Route
          path="inventory"
          element={
            <VendorInventorySection
              books={myBooks}
              priceHistory={priceHistory}
              onUpdateBookStock={(bookId, newQty) => {
                setBooks((prev) =>
                  prev.map((b) =>
                    b.id === bookId
                      ? {
                          ...b,
                          availableQuantity: newQty,
                          stockStatus:
                            newQty <= 0
                              ? 'Out of Stock'
                              : newQty <= 12
                              ? 'Low Stock'
                              : 'In Stock',
                        }
                      : b
                  )
                );
                showToast(`Stock quantity updated to ${newQty} copies.`);
              }}
            />
          }
        />
        <Route
          path="orders"
          element={
            <VendorOrdersSection
              orders={myOrders}
              books={myBooks}
              onUpdateOrder={(updated) => {
                setOrders((prev) =>
                  prev.map((o) => (o.orderId === updated.orderId ? updated : o))
                );
                showToast(`Order ${updated.orderId} updated to ${updated.orderStatus}.`);
              }}
            />
          }
        />
        <Route
          path="earnings"
          element={
            <VendorSalesEarningsSection
              vendor={activeVendor}
              payout={myPayout}
              orders={myOrders}
              books={myBooks}
              refunds={myRefunds}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="payments"
          element={
            <VendorPaymentsSection
              vendor={activeVendor}
              payout={myPayout}
              payoutHistory={myPayoutHistory}
              refunds={myRefunds}
            />
          }
        />
        <Route
          path="notifications"
          element={
            <VendorNotificationsSection
              notifications={myNotifications}
              onMarkRead={(id) =>
                setVendorNotifications((prev) =>
                  prev.map((n) => (n.id === id ? { ...n, read: true } : n))
                )
              }
              onMarkAllRead={() =>
                setVendorNotifications((prev) =>
                  prev.map((n) =>
                    n.vendorId === activeVendorId ? { ...n, read: true } : n
                  )
                )
              }
            />
          }
        />
        <Route
          path="profile"
          element={
            <AdminProfileSection
              adminUser={portalUser}
              onUpdateProfile={updatePortalProfile}
              onLogout={() => {
                logoutPortalUser();
                navigate('/admin/login', { replace: true });
              }}
              onShowToast={showToast}
            />
          }
        />
        <Route path="*" element={<Navigate to="/vendor/overview" replace />} />
      </Routes>
    </AdminDashboardLayout>
  );
}
