import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShoppingCart,
  Store,
  Users,
  BookOpen,
} from 'lucide-react';
import {
  AdminStatusBadge,
  rankSearchMatch,
} from '../AdminShared';
import {
  DashboardHeroBanner,
  DashboardKpiTile,
  DashboardPillBarChart,
} from '../AdminDashboardVisuals';
import { formatINR } from '../../../data/books';
import { MONTHLY_ANALYTICS_SERIES } from '../../../data/adminSampleData';

const SUPER_PERIODS = [
  { key: 'revenue', label: 'Revenue' },
  { key: 'orders', label: 'Orders' },
  { key: 'customers', label: 'Buyers' },
];

const formatShortINR = (n) => {
  const num = Number(n || 0);
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${Math.round(num / 1000)}k`;
  return formatINR(num);
};

export function SuperAdminOverviewSection({
  orders = [],
  vendors = [],
  customers = [],
  books = [],
  submissions = [],
  notifications = [],
  searchQuery = '',
  onClearSearch,
  onQuickApproveVendor,
  onQuickRejectVendor,
}) {
  const navigate = useNavigate();
  const [chartPeriod, setChartPeriod] = useState('revenue');
  const q = searchQuery.trim();

  const totalPlatformRevenue = MONTHLY_ANALYTICS_SERIES.reduce(
    (s, m) => s + m.platformRevenue,
    0
  );
  const totalOrders = orders.length;
  const deliveredOrders = orders.filter((o) => o.orderStatus === 'Delivered').length;
  const totalVendors = vendors.length;
  const activeVendors = vendors.filter((v) => v.status === 'active').length;
  const activeVendorPct = totalVendors > 0 ? Math.round((activeVendors / totalVendors) * 100) : 0;
  const totalCustomers = customers.length;
  const totalBooks = books.length;
  const pendingBookApprovals = useMemo(
    () => submissions.filter((s) => ['pending_approval', 'under_review'].includes(s.status)),
    [submissions]
  );
  const pendingVendors = useMemo(
    () => vendors.filter((v) => v.status === 'pending_approval'),
    [vendors]
  );

  const sortedApprovals = useMemo(() => {
    if (!q) return pendingBookApprovals.slice(0, 4);
    return pendingBookApprovals
      .map((s, idx) => ({
        item: s,
        idx,
        score: rankSearchMatch(q, s.title, s.author, s.vendorName, s.category, s.status),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [pendingBookApprovals, q]);

  const sortedPendingVendors = useMemo(() => {
    if (!q) return pendingVendors;
    return pendingVendors
      .map((v, idx) => ({
        item: v,
        idx,
        score: rankSearchMatch(q, v.storeName, v.ownerName, v.city, v.state),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [pendingVendors, q]);

  const sortedVendors = useMemo(() => {
    if (!q) return vendors.slice(0, 5);
    return vendors
      .map((v, idx) => ({
        item: v,
        idx,
        score: rankSearchMatch(q, v.storeName, v.ownerName, v.city, v.state, v.status),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [vendors, q]);

  const sortedOrders = useMemo(() => {
    if (!q) return orders.slice(0, 5);
    return orders
      .map((o, idx) => ({
        item: o,
        idx,
        score: rankSearchMatch(q, o.orderId, o.customer, o.vendor, o.book, o.orderStatus),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [orders, q]);

  const sortedActivities = useMemo(() => {
    if (!q) return notifications.slice(0, 4);
    return notifications
      .map((n, idx) => ({
        item: n,
        idx,
        score: rankSearchMatch(q, n.title, n.message),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [notifications, q]);

  const chartConfig = useMemo(() => {
    if (chartPeriod === 'orders') {
      const series = MONTHLY_ANALYTICS_SERIES.map((m) => ({
        key: m.label,
        label: m.label,
        value: m.orders,
        displayValue: `${m.orders}`,
      }));
      const total = series.reduce((s, d) => s + d.value, 0);
      const peak = series.reduce((b, c) => (c.value > b.value ? c : b), series[0]);
      return {
        subtitle: `${total.toLocaleString('en-IN')} total orders · Peak ${peak.label} (${peak.value})`,
        series,
        valueType: 'count',
        yAxisLabel: 'Orders Count',
        xAxisLabel: 'Months (2026)',
      };
    }

    if (chartPeriod === 'customers') {
      const series = MONTHLY_ANALYTICS_SERIES.map((m) => ({
        key: m.label,
        label: m.label,
        value: m.newCustomers,
        displayValue: `+${m.newCustomers}`,
      }));
      const total = series.reduce((s, d) => s + d.value, 0);
      const peak = series.reduce((b, c) => (c.value > b.value ? c : b), series[0]);
      return {
        subtitle: `${total.toLocaleString('en-IN')} new readers · Peak ${peak.label} (${peak.displayValue})`,
        series,
        valueType: 'count',
        yAxisLabel: 'New Buyers',
        xAxisLabel: 'Months (2026)',
      };
    }

    const series = MONTHLY_ANALYTICS_SERIES.map((m) => ({
      key: m.label,
      label: m.label,
      value: m.platformRevenue,
      displayValue: formatShortINR(m.platformRevenue),
    }));
    const peak = series.reduce((b, c) => (c.value > b.value ? c : b), series[0]);
    return {
      subtitle: `${formatINR(totalPlatformRevenue)} total · Peak ${peak.label} (${peak.displayValue})`,
      series,
      valueType: 'currency',
      yAxisLabel: 'Revenue (₹)',
      xAxisLabel: 'Months (2026)',
    };
  }, [chartPeriod, totalPlatformRevenue]);

  return (
    <div>
      <div className="ad-dash-stack">
        <DashboardHeroBanner
          badgeLeft="BOOKNOVA HQ"
          headline="Your platform, at a glance."
          ctaLabel="Book Approvals"
          onCtaClick={() => navigate('/superadmin/approvals')}
        />

        {/* Primary 4 KPI Tiles + Secondary 3 KPI Strip preserving all 7 stats */}
        <div className="ad-kpi-row-4">
          <DashboardKpiTile
            label="Total Revenue"
            value={formatINR(totalPlatformRevenue)}
            badge="+12%"
            badgeTone="mint"
            subtext="Platform fees"
            onClick={() => navigate('/superadmin/finance')}
          />
          <DashboardKpiTile
            label="Active Vendors"
            value={activeVendors}
            subtext={`of ${totalVendors} stores`}
            ringPercent={activeVendorPct}
            onClick={() => navigate('/superadmin/vendors')}
          />
          <DashboardKpiTile
            label="Total Orders"
            value={totalOrders}
            icon={ShoppingCart}
            badge={`${deliveredOrders} Delivered`}
            badgeTone="dark"
            highlight
            onClick={() => navigate('/superadmin/orders')}
          />
          <DashboardKpiTile
            label="Pending Approvals"
            value={pendingBookApprovals.length + pendingVendors.length}
            badge={`${pendingBookApprovals.length}B · ${pendingVendors.length}V`}
            badgeTone={pendingBookApprovals.length + pendingVendors.length > 0 ? 'amber' : 'mint'}
            subtext="Needs review"
            onClick={() => navigate('/superadmin/approvals')}
          />
        </div>

        <div className="ad-kpi-strip-3">
          <DashboardKpiTile
            label="Total Vendors"
            value={totalVendors}
            icon={Store}
            subtext="Registered stores"
            onClick={() => navigate('/superadmin/vendors')}
          />
          <DashboardKpiTile
            label="Total Customers"
            value={totalCustomers}
            icon={Users}
            subtext="Registered buyers"
            onClick={() => navigate('/superadmin/customers')}
          />
          <DashboardKpiTile
            label="Total Books"
            value={totalBooks}
            icon={BookOpen}
            subtext="Catalog titles"
            onClick={() => navigate('/superadmin/books')}
          />
        </div>
      </div>

      {q && (
        <div className="ad-search-live-bar">
          <span>
            Sorted live for <strong>“{q}”</strong> · {sortedOrders.length} orders ·{' '}
            {sortedVendors.length} vendors · {sortedApprovals.length} pending books (press Enter to jump)
          </span>
          {onClearSearch && (
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={onClearSearch}
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Sorted Overview Rows Container */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Bar Graph + Pending Book Approvals */}
      <div
        className="ad-dash-bar-row"
        style={{
          marginBottom: 0,
          order: q && sortedApprovals.length === 0 ? 3 : 1,
        }}
      >
        <DashboardPillBarChart
          title="Monthly Revenue & Growth"
          subtitle={chartConfig.subtitle}
          series={chartConfig.series}
          valueType={chartConfig.valueType}
          yAxisLabel={chartConfig.yAxisLabel}
          xAxisLabel={chartConfig.xAxisLabel}
          periods={SUPER_PERIODS}
          activePeriod={chartPeriod}
          onPeriodChange={setChartPeriod}
          onBarClick={() => {
            if (chartPeriod === 'orders') navigate('/superadmin/orders');
            else if (chartPeriod === 'customers') navigate('/superadmin/customers');
            else navigate('/superadmin/finance');
          }}
        />

        <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
          <div className="ad-panel__head">
            <div>
              <h2>Pending Book Approvals</h2>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--primary"
              onClick={() => navigate('/superadmin/approvals')}
            >
              Review Queue
            </button>
          </div>
          <div className="ad-activity-list">
            {sortedApprovals.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
                {q ? `No pending book submissions match “${q}”.` : 'No pending book submissions waiting in queue.'}
              </p>
            ) : (
              sortedApprovals.map((sub) => (
                <motion.div
                  layout
                  transition={{ duration: 0.18 }}
                  key={sub.id}
                  className="ad-activity-item is-unread ad-activity-item--clickable"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate('/superadmin/approvals')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/superadmin/approvals');
                    }
                  }}
                >
                  <div className="ad-book-cell">
                    <img src={sub.coverImage} alt={sub.title} className="ad-book-thumb" />
                    <div>
                      <strong>{sub.title}</strong>
                      <p>
                        By {sub.author} · {sub.vendorName} · {formatINR(sub.sellingPrice)}
                      </p>
                    </div>
                  </div>
                  <div className="ad-actions-cell">
                    <AdminStatusBadge status={sub.status} />
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--pista"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('/superadmin/approvals');
                      }}
                    >
                      Inspect
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Pending Vendor Applications + Recent Vendor Registrations */}
      <div
        className="ad-grid-2"
        style={{
          order: q ? (sortedPendingVendors.length > 0 || sortedVendors.length > 0 ? 1 : 4) : 2,
        }}
      >
        <section className="ad-panel ad-panel--compact">
          <div className="ad-panel__head">
            <div>
              <h2>Pending Vendor Applications</h2>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={() => navigate('/superadmin/vendors')}
            >
              All Vendors
            </button>
          </div>
          <div className="ad-activity-list">
            {sortedPendingVendors.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
                {q ? `No pending vendor applications match “${q}”.` : 'No pending vendor applications right now.'}
              </p>
            ) : (
              sortedPendingVendors.map((v) => (
                <motion.div layout transition={{ duration: 0.18 }} key={v.id} className="ad-activity-item is-unread">
                  <div>
                    <strong>{v.storeName}</strong>
                    <p>
                      {v.ownerName} · {v.city}, {v.state} ({v.registrationDate})
                    </p>
                  </div>
                  <div className="ad-actions-cell">
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--primary"
                      onClick={() => onQuickApproveVendor?.(v.id)}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="ad-btn ad-btn--sm ad-btn--ghost"
                      onClick={() => onQuickRejectVendor?.(v.id)}
                    >
                      Reject
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </section>

        <section className="ad-panel ad-panel--compact">
          <div className="ad-panel__head">
            <div>
              <h2>Recent Vendor Registrations</h2>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={() => navigate('/superadmin/vendors')}
            >
              View All
            </button>
          </div>
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact ad-table--tight">
              <thead>
                <tr>
                  <th>Store Name</th>
                  <th>Owner</th>
                  <th>Location</th>
                  <th>Reg. Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedVendors.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '1rem', color: 'var(--ad-text-muted)' }}>
                      No vendors match “{q}”.
                    </td>
                  </tr>
                ) : (
                  sortedVendors.map((v) => (
                    <motion.tr
                      layout
                      transition={{ duration: 0.18 }}
                      key={v.id}
                      className="ad-row-clickable"
                      onClick={() => navigate('/superadmin/vendors')}
                    >
                      <td><strong>{v.storeName}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{v.ownerName}</td>
                      <td>{v.city}, {v.state}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{v.registrationDate}</td>
                      <td><AdminStatusBadge status={v.status} /></td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Recent Orders + Recent Platform Activities */}
      <div
        className="ad-grid-orders"
        style={{
          order: q ? (sortedOrders.length > 0 || sortedActivities.length > 0 ? 1 : 4) : 3,
        }}
      >
        <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
          <div className="ad-panel__head">
            <div>
              <h2>Recent Orders</h2>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={() => navigate('/superadmin/orders')}
            >
              View Orders
            </button>
          </div>
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact ad-table--tight">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Vendor</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '1rem', color: 'var(--ad-text-muted)' }}>
                      No orders match “{q}”.
                    </td>
                  </tr>
                ) : (
                  sortedOrders.map((o) => (
                    <motion.tr
                      layout
                      transition={{ duration: 0.18 }}
                      key={o.orderId}
                      className="ad-row-clickable"
                      onClick={() => navigate('/superadmin/orders')}
                    >
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{o.orderId}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{o.customer}</td>
                      <td>{o.vendor}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatINR(o.orderAmount)}</td>
                      <td><AdminStatusBadge status={o.orderStatus} /></td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
          <div className="ad-panel__head">
            <div>
              <h2>Recent Platform Activities</h2>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={() => navigate('/superadmin/notifications')}
            >
              View All
            </button>
          </div>
          <div className="ad-activity-list">
            {sortedActivities.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
                No platform activities match “{q}”.
              </p>
            ) : (
              sortedActivities.map((n) => (
                <motion.div
                  layout
                  transition={{ duration: 0.18 }}
                  key={n.id}
                  className={`ad-activity-item ad-activity-item--clickable ${!n.read ? 'is-unread' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate('/superadmin/notifications')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/superadmin/notifications');
                    }
                  }}
                >
                  <div>
                    <strong>{n.title}</strong>
                    <p>{n.message}</p>
                  </div>
                  <small style={{ color: 'var(--ad-text-muted)', whiteSpace: 'nowrap' }}>
                    {n.timestamp}
                  </small>
                </motion.div>
              ))
            )}
          </div>
        </section>
      </div>
      </div>
    </div>
  );
}
