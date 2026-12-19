import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Store,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  BookOpen,
  TrendingUp,
  IndianRupee,
  PiggyBank,
  RotateCcw,
  Wallet,
  ArrowUpRight,
} from 'lucide-react';
import {
  AdminStatCard,
  AdminStatusBadge,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

export function AdminOverviewSection({
  orders = [],
  vendors = [],
  books = [],
  payouts = [],
  refunds = [],
  notifications = [],
  financeSummary,
  onQuickApproveVendor,
  onQuickRejectVendor,
}) {
  const navigate = useNavigate();

  const totalOrdersCount = orders.length;
  const totalVendors = vendors.length;
  const activeVendors = vendors.filter((v) => v.status === 'active').length;
  const pendingVendors = vendors.filter(
    (v) => v.status === 'pending_approval' || v.status === 'new_application'
  );
  const rejectedVendors = vendors.filter((v) => v.status === 'rejected').length;
  const suspendedVendors = vendors.filter((v) => v.status === 'suspended').length;
  const totalBooks = books.length;
  const totalSales =
    financeSummary?.grossSales ||
    orders.reduce((s, o) => s + Number(o.orderAmount || 0), 0);
  const totalPlatformRevenue =
    (financeSummary?.commissionRevenue || 0) +
    (financeSummary?.otherPlatformIncome || 0);
  const totalExpenses =
    (financeSummary?.operationalExpenses || 0) +
    (financeSummary?.marketingExpenses || 0) +
    (financeSummary?.maintenanceExpenses || 0) +
    (financeSummary?.otherExpenses || 0);
  const netProfitOrLoss = totalPlatformRevenue - totalExpenses;
  const pendingRefundsCount = refunds.filter((r) => r.refundStatus === 'Pending').length;
  const pendingPayoutAmount = payouts.reduce(
    (s, p) => s + Number(p.pendingPayment || 0),
    0
  );

  return (
    <div>
      <div className="ad-page-head">
        <div>
          <h1>Super Admin Dashboard Overview</h1>
          <p>
            Unified marketplace telemetry across customer orders, multi-vendor stores,
            catalogs, payouts, and net profit/loss.
          </p>
        </div>
        <div className="ad-head-actions">
          <button
            type="button"
            className="ad-btn ad-btn--pista"
            onClick={() => navigate('/admin/reports')}
          >
            <span>Open Reports</span>
            <ArrowUpRight size={15} />
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            onClick={() => navigate('/admin/vendors')}
          >
            <span>Review Applications ({pendingVendors.length})</span>
          </button>
        </div>
      </div>

      {/* 12 Overview Statistic Cards */}
      <div className="ad-kpi-grid">
        <AdminStatCard
          icon={ShoppingCart}
          label="Total Orders"
          value={totalOrdersCount.toLocaleString('en-IN')}
          trend="+14.2%"
          subtext="vs last cycle"
          tone="forest"
          onClick={() => navigate('/admin/orders')}
        />
        <AdminStatCard
          icon={Store}
          label="Total Registered Vendors"
          value={totalVendors}
          trend="6 categories"
          subtext="All statuses"
          onClick={() => navigate('/admin/vendors')}
        />
        <AdminStatCard
          icon={CheckCircle2}
          label="Active Vendors"
          value={activeVendors}
          trend="Live stores"
          subtext="Selling now"
          tone="pista"
          onClick={() => navigate('/admin/vendors')}
        />
        <AdminStatCard
          icon={Clock}
          label="Pending Vendor Applications"
          value={pendingVendors.length}
          trend="Needs review"
          subtext="OTP / Docs"
          onClick={() => navigate('/admin/vendors')}
        />
        <AdminStatCard
          icon={XCircle}
          label="Rejected Vendors"
          value={rejectedVendors}
          subtext="Incomplete KYC"
          onClick={() => navigate('/admin/vendors')}
        />
        <AdminStatCard
          icon={Ban}
          label="Suspended Vendors"
          value={suspendedVendors}
          subtext="SLA / Hold"
          tone="danger"
          onClick={() => navigate('/admin/vendors')}
        />
        <AdminStatCard
          icon={BookOpen}
          label="Total Books"
          value={totalBooks}
          trend={`${books.filter((b) => b.listingStatus === 'pending').length} pending`}
          subtext="Marketplace SKUs"
          onClick={() => navigate('/admin/books')}
        />
        <AdminStatCard
          icon={TrendingUp}
          label="Total Sales (GMV)"
          value={formatINR(totalSales)}
          trend="+18.6%"
          subtext="Monthly period"
          onClick={() => navigate('/admin/finance')}
        />
        <AdminStatCard
          icon={IndianRupee}
          label="Total Platform Revenue"
          value={formatINR(totalPlatformRevenue)}
          trend="Commission + Fees"
          subtext="BookNova share"
          tone="pista"
          onClick={() => navigate('/admin/finance')}
        />
        <AdminStatCard
          icon={PiggyBank}
          label={netProfitOrLoss >= 0 ? 'Net Profit' : 'Net Loss'}
          value={`${netProfitOrLoss < 0 ? '-' : ''}${formatINR(Math.abs(netProfitOrLoss))}`}
          trend={netProfitOrLoss >= 0 ? 'Profitable' : 'Loss Period'}
          subtext="After expenses"
          tone={netProfitOrLoss >= 0 ? 'default' : 'danger'}
          onClick={() => navigate('/admin/finance')}
        />
        <AdminStatCard
          icon={RotateCcw}
          label="Pending Refund Requests"
          value={pendingRefundsCount}
          trend="Action required"
          subtext="Customer claims"
          onClick={() => navigate('/admin/refunds')}
        />
        <AdminStatCard
          icon={Wallet}
          label="Pending Vendor Payments"
          value={formatINR(pendingPayoutAmount)}
          trend={`${payouts.filter((p) => p.pendingPayment > 0).length} vendors`}
          subtext="Settlement queue"
          onClick={() => navigate('/admin/payouts')}
        />
      </div>

      {/* Tables & Feeds Row */}
      <div className="ad-grid-2">
        <section className="ad-panel">
          <div className="ad-panel__head">
            <div>
              <h2>Recent Orders</h2>
              <p className="ad-panel__sub">Latest customer checkouts routed to vendors</p>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={() => navigate('/admin/orders')}
            >
              View All
            </button>
          </div>

          <div className="ad-table-wrap">
            <table className="ad-table">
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
                {orders.slice(0, 5).map((o) => (
                  <tr key={o.orderId}>
                    <td><strong>{o.orderId}</strong></td>
                    <td>{o.customer}</td>
                    <td>{o.vendor}</td>
                    <td>{formatINR(o.orderAmount)}</td>
                    <td><AdminStatusBadge status={o.orderStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ad-panel">
          <div className="ad-panel__head">
            <div>
              <h2>Pending Vendor Approvals</h2>
              <p className="ad-panel__sub">Immediate verification queue for bookstore onboarding</p>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--ghost"
              onClick={() => navigate('/admin/vendors')}
            >
              Manage Vendors
            </button>
          </div>

          <div className="ad-activity-list">
            {pendingVendors.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
                All incoming vendor applications have been reviewed.
              </p>
            ) : (
              pendingVendors.slice(0, 4).map((v) => (
                <div key={v.id} className="ad-activity-item is-unread">
                  <div>
                    <strong>
                      {v.storeName} · <small>{v.city}, {v.state}</small>
                    </strong>
                    <p>
                      Owner: {v.ownerName} · {v.businessType} · {v.verificationStatus}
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
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Bottom: Financial Summary & Recent Activities */}
      <div className="ad-grid-2">
        <section className="ad-panel">
          <div className="ad-panel__head">
            <div>
              <h2>Financial Summary (Current Cycle)</h2>
              <p className="ad-panel__sub">Customer sales vs vendor earnings vs platform profit</p>
            </div>
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--pista"
              onClick={() => navigate('/admin/finance')}
            >
              Full Ledger
            </button>
          </div>
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div>
              <span>Total Gross Sales</span>
              <strong>{formatINR(totalSales)}</strong>
            </div>
            <div>
              <span>Vendor Share Earnings</span>
              <strong>{formatINR(financeSummary?.vendorEarnings || 0)}</strong>
            </div>
            <div>
              <span>BookNova Platform Revenue</span>
              <strong>{formatINR(totalPlatformRevenue)}</strong>
            </div>
            <div>
              <span>Operating + Marketing Expenses</span>
              <strong>{formatINR(totalExpenses)}</strong>
            </div>
            <div>
              <span>Paid to Vendors</span>
              <strong>{formatINR(financeSummary?.paidToVendors || 0)}</strong>
            </div>
            <div>
              <span>Net Marketplace Profit</span>
              <strong style={{ color: 'var(--ad-success)' }}>
                {formatINR(netProfitOrLoss)}
              </strong>
            </div>
          </div>
        </section>

        <section className="ad-panel">
          <div className="ad-panel__head">
            <div>
              <h2>Recent Platform Activities</h2>
              <p className="ad-panel__sub">Live audit events across vendors, orders, and catalog</p>
            </div>
          </div>
          <div className="ad-activity-list">
            {notifications.slice(0, 4).map((act) => (
              <div
                key={act.id}
                className={`ad-activity-item ${!act.read ? 'is-unread' : ''}`}
              >
                <div>
                  <strong>{act.title}</strong>
                  <p>{act.message}</p>
                </div>
                <small style={{ color: 'var(--ad-text-muted)', whiteSpace: 'nowrap' }}>
                  {act.timestamp}
                </small>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
