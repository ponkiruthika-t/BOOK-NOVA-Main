import React, { useState } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  Users,
  BookOpen,
  FileCheck2,
  ShoppingCart,
  Wallet,
  FolderTree,
  Globe,
  BarChart3,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { AdminAuthPage } from './AdminAuthPage';
import { AdminDashboardLayout } from './AdminDashboardLayout';
import { SuperAdminOverviewSection } from './superadmin/SuperAdminOverviewSection';
import { SuperAdminBookApprovalsSection } from './superadmin/SuperAdminBookApprovalsSection';
import {
  SuperAdminCustomersSection,
  SuperAdminCategoriesSection,
  SuperAdminWebsiteContentSection,
  SuperAdminReviewsComplaintsSection,
} from './superadmin/SuperAdminCoreSections';
import { SuperAdminFinanceSuiteSection } from './superadmin/SuperAdminFinanceSuiteSection';
import { AdminVendorsSection } from './sections/AdminVendorsSection';
import { AdminBooksSection } from './sections/AdminBooksSection';
import { AdminOrdersSection } from './sections/AdminOrdersSection';
import { AdminReportsSection } from './sections/AdminReportsSection';
import { AdminStaffSection } from './sections/AdminStaffSection';
import { AdminNotificationsSection } from './sections/AdminNotificationsSection';
import { AdminProfileSection } from './sections/AdminProfileSection';
import { AdminSettingsSection } from './sections/AdminSettingsSection';
import '../../styles/SuperAdminDashboard.css';

/**
 * Super Admin Sidebar navigation items.
 */
export const SUPER_ADMIN_SIDEBAR_ITEMS = [
  { key: 'overview', path: '/superadmin/overview', label: 'Dashboard', icon: LayoutDashboard, group: 'Platform' },
  { key: 'vendors', path: '/superadmin/vendors', label: 'Vendor Management', icon: Store, group: 'Entities' },
  { key: 'customers', path: '/superadmin/customers', label: 'Customer Management', icon: Users, group: 'Entities' },
  { key: 'books', path: '/superadmin/books', label: 'Book Management', icon: BookOpen, group: 'Catalog' },
  { key: 'approvals', path: '/superadmin/approvals', label: 'Book Approvals', icon: FileCheck2, group: 'Catalog' },
  { key: 'orders', path: '/superadmin/orders', label: 'Order Management', icon: ShoppingCart, group: 'Commerce' },
  { key: 'finance', path: '/superadmin/finance', label: 'Payments & Finance', icon: Wallet, group: 'Commerce' },
  { key: 'categories', path: '/superadmin/categories', label: 'Category Management', icon: FolderTree, group: 'Storefront' },
  { key: 'website-content', path: '/superadmin/website-content', label: 'Website Content Management', icon: Globe, group: 'Storefront' },
  { key: 'reports', path: '/superadmin/reports', label: 'Reports & Analytics', icon: BarChart3, group: 'Insights' },
  { key: 'reviews', path: '/superadmin/reviews', label: 'Reviews & Complaints', icon: MessageSquareWarning, group: 'Insights' },
  { key: 'staff', path: '/superadmin/staff', label: 'Staff & Access Management', icon: ShieldCheck, group: 'Governance' },
];

export function PortalAuthScreen({ mode = 'login' }) {
  const navigate = useNavigate();
  const { signInPortalUser, showToast } = useMarketplace();

  const handleAuthSuccess = (sessionUser, authType, rememberMe) => {
    const resolved = signInPortalUser(sessionUser, authType, rememberMe);
    if (resolved.portalRole === 'admin') {
      showToast(`Signed into ${resolved.storeName || 'Vendor'} Dashboard.`);
      navigate('/vendor/overview', { replace: true });
    } else {
      showToast(`Signed into Super Admin Control (${resolved.name}).`);
      navigate('/superadmin/overview', { replace: true });
    }
  };

  return (
    <AdminAuthPage
      initialAuthMode={mode}
      onBackToStore={() => navigate('/')}
      onAuthSuccess={handleAuthSuccess}
    />
  );
}

export function SuperAdminApp() {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    portalUser,
    logoutPortalUser,
    updatePortalProfile,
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
    staff,
    setStaff,
    staffActivity,
    settings,
    setSettings,
    priceHistory,
    reviewBookSubmission,
    updateBookPriceBySuperAdmin,
    decideVendorPriceRequest,
    syncVendorStatusToBackend,
  } = useMarketplace();

  const [overviewSearch, setOverviewSearch] = useState('');

  if (!portalUser) {
    return <Navigate to="/admin/login" replace />;
  }

  if (portalUser.portalRole === 'admin') {
    return <Navigate to="/vendor/overview" replace />;
  }

  const activeSegment =
    location.pathname.replace(/^\/(superadmin|admin)\/?/, '').split('/')[0] || 'overview';

  const handleVendorStatus = (vendorId, nextStatus, reason = '') => {
    const target = vendors.find((v) => v.id === vendorId);
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? {
              ...v,
              status: nextStatus,
              verificationStatus: nextStatus === 'active' ? 'Verified' : v.verificationStatus,
              rejectionReason: nextStatus === 'rejected' ? reason : v.rejectionReason,
              suspensionReason: nextStatus === 'suspended' ? reason : v.suspensionReason,
            }
          : v
      )
    );
    if (target?.dbId) {
      syncVendorStatusToBackend(target.dbId, nextStatus, reason);
    }
    showToast(`${target?.storeName || vendorId} updated to ${nextStatus.replace('_', ' ')}.`);
  };

  const handleSaveVendor = (vendorObj) => {
    setVendors((prev) => {
      const exists = prev.some((v) => v.id === vendorObj.id);
      return exists
        ? prev.map((v) => (v.id === vendorObj.id ? vendorObj : v))
        : [vendorObj, ...prev];
    });
    showToast(`Vendor "${vendorObj.storeName}" saved.`);
  };

  const handleToggleBookFlag = (bookId, flag) => {
    setBooks((prev) =>
      prev.map((b) =>
        b.id === bookId
          ? {
              ...b,
              [flag]: flag === 'isActiveOnStore' ? !(b.isActiveOnStore !== false) : !b[flag],
            }
          : b
      )
    );
    showToast(`Updated book "${flag}" setting.`);
  };

  const handleSimulatePayout = (payoutId, paidAmt, txRef) => {
    const today = new Date().toISOString().slice(0, 10);
    setPayouts((prev) =>
      prev.map((p) => {
        if (p.id !== payoutId) return p;
        const nextPaid = p.alreadyPaid + paidAmt;
        const nextPending = Math.max(0, p.netPayable - nextPaid);
        return {
          ...p,
          alreadyPaid: nextPaid,
          pendingPayment: nextPending,
          transactionId: txRef,
          paymentDate: today,
          paymentStatus: nextPending === 0 ? 'Paid' : 'Pending',
        };
      })
    );
    setTransactions((prev) => [
      {
        id: `TXN-${Math.floor(90500 + Math.random() * 400)}`,
        date: today,
        type: 'Simulated Vendor Payout',
        party: `${payoutId} · ${txRef}`,
        category: 'Vendor Payout',
        amount: paidAmt,
        flow: 'out',
        status: 'Completed',
      },
      ...prev,
    ]);
    showToast(`Simulated payout of ₹${paidAmt.toLocaleString('en-IN')} recorded.`);
  };

  return (
    <AdminDashboardLayout
      activeKey={activeSegment}
      sidebarItems={SUPER_ADMIN_SIDEBAR_ITEMS}
      groups={['Platform', 'Entities', 'Catalog', 'Commerce', 'Storefront', 'Insights', 'Governance']}
      brandTargetPath="/superadmin/overview"
      portalLabel="Super Admin Platform Control"
      notificationsPath="/superadmin/notifications"
      profilePath="/superadmin/profile"
      settingsPath="/superadmin/settings"
      searchRoutes={{
        order: '/superadmin/orders',
        vendor: '/superadmin/vendors',
        book: '/superadmin/books',
        submission: '/superadmin/approvals',
        customer: '/superadmin/customers',
        offer: '/superadmin/website-content',
      }}
      adminUser={portalUser}
      notifications={adminNotifications}
      onMarkAllNotificationsRead={() =>
        setAdminNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
      orders={orders}
      vendors={vendors}
      books={books}
      customers={customers}
      submissions={submissions}
      offers={offers}
      searchQuery={overviewSearch}
      onSearchQueryChange={setOverviewSearch}
      showGlobalSearch={activeSegment === 'overview'}
      onLogout={() => {
        logoutPortalUser();
        navigate('/admin/login', { replace: true });
      }}
    >
      <Routes>
        <Route index element={<Navigate to="/superadmin/overview" replace />} />
        <Route
          path="overview"
          element={
            <SuperAdminOverviewSection
              orders={orders}
              vendors={vendors}
              customers={customers}
              books={books}
              submissions={submissions}
              notifications={adminNotifications}
              searchQuery={overviewSearch}
              onClearSearch={() => setOverviewSearch('')}
              onQuickApproveVendor={(id) => handleVendorStatus(id, 'active')}
              onQuickRejectVendor={(id) =>
                handleVendorStatus(id, 'rejected', 'Rejected from overview queue')
              }
            />
          }
        />
        <Route
          path="vendors"
          element={
            <AdminVendorsSection
              vendors={vendors}
              books={books}
              orders={orders}
              onChangeVendorStatus={handleVendorStatus}
              onSaveVendor={handleSaveVendor}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="customers"
          element={
            <SuperAdminCustomersSection
              customers={customers}
              orders={orders}
              onToggleBlockCustomer={(custId) => {
                setCustomers((prev) =>
                  prev.map((c) =>
                    c.id === custId
                      ? { ...c, status: c.status === 'Blocked' ? 'Active' : 'Blocked' }
                      : c
                  )
                );
                showToast('Customer status updated.');
              }}
            />
          }
        />
        <Route
          path="books"
          element={
            <AdminBooksSection
              books={books}
              categories={categories}
              vendors={vendors}
              priceHistory={priceHistory}
              onSaveBook={(bookObj) => {
                setBooks((prev) => {
                  const exists = prev.some((b) => b.id === bookObj.id);
                  return exists
                    ? prev.map((b) => (b.id === bookObj.id ? bookObj : b))
                    : [bookObj, ...prev];
                });
                showToast(`Book "${bookObj.bookName}" saved.`);
              }}
              onDeleteBook={(bookId) => {
                setBooks((prev) => prev.filter((b) => b.id !== bookId));
                showToast('Book deleted from catalog.');
              }}
              onToggleListingStatus={(bookId, status) => {
                setBooks((prev) =>
                  prev.map((b) => (b.id === bookId ? { ...b, listingStatus: status } : b))
                );
                showToast(`Listing updated to ${status}.`);
              }}
              onToggleBookFlag={handleToggleBookFlag}
              onUpdateBookPrice={updateBookPriceBySuperAdmin}
              onDecidePriceRequest={decideVendorPriceRequest}
              onSaveCategories={setCategories}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="approvals"
          element={
            <SuperAdminBookApprovalsSection
              submissions={submissions}
              vendors={vendors}
              onReviewDecision={reviewBookSubmission}
            />
          }
        />
        <Route
          path="orders"
          element={
            <AdminOrdersSection
              orders={orders}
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
          path="finance"
          element={
            <SuperAdminFinanceSuiteSection
              transactions={transactions}
              payouts={payouts}
              refunds={refunds}
              onAddExpense={(tx) => {
                setTransactions((p) => [tx, ...p]);
                showToast('Expense entry recorded locally.');
              }}
              onSimulatePayout={handleSimulatePayout}
              onDecideRefund={(refundId, nextStatus) => {
                setRefunds((prev) =>
                  prev.map((r) =>
                    r.refundId === refundId ? { ...r, refundStatus: nextStatus } : r
                  )
                );
                showToast(`Refund ${refundId} marked as ${nextStatus}.`);
              }}
            />
          }
        />
        <Route
          path="categories"
          element={
            <SuperAdminCategoriesSection
              categories={categories}
              books={books}
              onSaveCategories={setCategories}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="website-content"
          element={
            <SuperAdminWebsiteContentSection
              siteContent={siteContent}
              onSaveSiteContent={(next) => {
                setSiteContent(next);
                showToast('Homepage storefront content updated live.');
              }}
              books={books}
              onToggleBookFlag={handleToggleBookFlag}
              offers={offers}
              categories={categories}
              vendors={vendors}
              onSaveOffer={(offerObj) => {
                setOffers((prev) => {
                  const exists = prev.some((o) => o.id === offerObj.id);
                  return exists
                    ? prev.map((o) => (o.id === offerObj.id ? offerObj : o))
                    : [offerObj, ...prev];
                });
                showToast(`Promotional offer "${offerObj.code}" saved.`);
              }}
              onDeleteOffer={(id) => {
                setOffers((prev) => prev.filter((o) => o.id !== id));
                showToast('Offer removed.');
              }}
            />
          }
        />
        <Route
          path="reports"
          element={
            <AdminReportsSection
              orders={orders}
              vendors={vendors}
              books={books}
              payouts={payouts}
              refunds={refunds}
              offers={offers}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="reviews"
          element={
            <SuperAdminReviewsComplaintsSection
              reviews={reviews}
              complaints={complaints}
              onToggleReview={(id) => {
                setReviews((prev) =>
                  prev.map((r) =>
                    r.id === id
                      ? { ...r, status: r.status === 'Hidden' ? 'Published' : 'Hidden' }
                      : r
                  )
                );
                showToast('Review moderation updated.');
              }}
              onUpdateComplaint={(id, status, note) => {
                setComplaints((prev) =>
                  prev.map((c) =>
                    c.id === id ? { ...c, status, resolutionNote: note } : c
                  )
                );
                showToast(`Complaint ${id} updated.`);
              }}
            />
          }
        />
        <Route
          path="staff"
          element={
            <AdminStaffSection
              staff={staff}
              staffActivity={staffActivity}
              onSaveStaffMember={(member) => {
                setStaff((prev) => {
                  const exists = prev.some((s) => s.id === member.id);
                  return exists
                    ? prev.map((s) => (s.id === member.id ? member : s))
                    : [member, ...prev];
                });
                showToast(`Staff account "${member.name}" updated.`);
              }}
              onToggleStaffStatus={(id) => {
                setStaff((prev) =>
                  prev.map((s) =>
                    s.id === id
                      ? { ...s, status: s.status === 'Active' ? 'Inactive' : 'Active' }
                      : s
                  )
                );
                showToast('Staff account status toggled.');
              }}
            />
          }
        />
        <Route
          path="notifications"
          element={
            <AdminNotificationsSection
              notifications={adminNotifications}
              onMarkRead={(id) =>
                setAdminNotifications((prev) =>
                  prev.map((n) => (n.id === id ? { ...n, read: true } : n))
                )
              }
              onMarkAllRead={() =>
                setAdminNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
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
        <Route
          path="settings"
          element={
            <AdminSettingsSection
              settings={settings}
              onSaveSettings={setSettings}
              onShowToast={showToast}
            />
          }
        />
        <Route path="*" element={<Navigate to="/superadmin/overview" replace />} />
      </Routes>
    </AdminDashboardLayout>
  );
}
