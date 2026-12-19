import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Clock,
  AlertTriangle,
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
import { resolveVendorOrderAmount } from './VendorOperationsSections';

const BAR_PERIODS = [
  { key: 'monthly', label: '6 Months' },
  { key: 'books', label: 'By Book' },
  { key: 'status', label: 'Order Status' },
];

const formatShortINR = (n) => {
  const num = Number(n || 0);
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${Math.round(num / 1000)}k`;
  return formatINR(num);
};

export function VendorOverviewSection({
  vendor,
  books = [],
  orders = [],
  payout,
  searchQuery = '',
  onClearSearch,
}) {
  const navigate = useNavigate();
  const [chartPeriod, setChartPeriod] = useState('monthly');
  const q = searchQuery.trim();

  const totalBooks = books.length;
  const approvedBooks = books.filter(
    (b) => ['approved', 'published'].includes(String(b.listingStatus || b.status || '').toLowerCase()) || b.isActive
  ).length;
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) =>
    ['Pending', 'Processing'].includes(o.orderStatus)
  ).length;
  const completedOrders = orders.filter((o) => o.orderStatus === 'Delivered').length;
  const fulfillmentPct = totalOrders > 0
    ? Math.round(((totalOrders - pendingOrders) / totalOrders) * 100)
    : 100;
  const availableStock = books.reduce(
    (s, b) => s + Number(b.availableQuantity || 0),
    0
  );

  const sortedBooks = useMemo(() => {
    const base = [...books].sort((a, b) => (b.unitsSold || 0) - (a.unitsSold || 0));
    if (!q) return base.slice(0, 4);
    return base
      .map((b) => ({
        item: b,
        score: rankSearchMatch(q, b.bookName, b.author, b.category, b.isbn),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || (b.item.unitsSold || 0) - (a.item.unitsSold || 0))
      .map((x) => x.item);
  }, [books, q]);

  const sortedOrders = useMemo(() => {
    if (!q) return orders.slice(0, 5);
    return orders
      .map((o, idx) => ({
        item: o,
        idx,
        score: rankSearchMatch(q, o.orderId, o.customer, o.book, o.orderStatus),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [orders, q]);

  const allLowStockBooks = useMemo(
    () => books.filter((b) => Number(b.availableQuantity || 0) <= 12),
    [books]
  );

  const sortedLowStock = useMemo(() => {
    if (!q) return allLowStockBooks.slice(0, 5);
    return allLowStockBooks
      .map((b, idx) => ({
        item: b,
        idx,
        score: rankSearchMatch(q, b.bookName, b.isbn, b.category, b.author),
      }))
      .filter((x) => x.score !== -1)
      .sort((a, b) => a.score - b.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [allLowStockBooks, q]);

  const chartConfig = useMemo(() => {
    if (chartPeriod === 'books') {
      const sourceBooks = q
        ? sortedBooks.length > 0
          ? sortedBooks
          : books.slice(0, 6)
        : books.slice(0, 6);
      const bookSeries = sourceBooks.slice(0, 6).map((b) => {
        const units = Number(b.unitsSold || 0);
        const firstWord = (b.bookName || '').replace(/^The\s+/i, '').split(/\s+/)[0] || 'Book';
        return {
          key: b.id,
          label: firstWord,
          value: units,
          displayValue: `${units}`,
          bookId: b.id,
        };
      });
      const totalUnits = bookSeries.reduce((s, d) => s + d.value, 0);
      const peak = bookSeries.reduce((best, cur) => (cur.value > best.value ? cur : best), { label: '—', value: 0 });
      return {
        subtitle: `${totalUnits} units sold · Peak ${peak.label} (${peak.value})`,
        series: bookSeries,
        valueType: 'count',
        yAxisLabel: 'Units Sold',
        xAxisLabel: 'Books',
      };
    }

    if (chartPeriod === 'status') {
      const statuses = ['Delivered', 'Shipped', 'Processing', 'Pending', 'Cancelled'];
      const statusSeries = statuses
        .map((st, idx) => {
          const count = orders.filter((o) => o.orderStatus === st).length;
          return {
            key: st,
            label: st.slice(0, 6),
            value: count,
            displayValue: `${count}`,
            status: st,
            score: q ? rankSearchMatch(q, st) : 0,
            idx,
          };
        })
        .sort((a, b) => {
          if (!q) return a.idx - b.idx;
          const aMatch = a.score === -1 ? 99 : a.score;
          const bMatch = b.score === -1 ? 99 : b.score;
          return aMatch - bMatch || a.idx - b.idx;
        });
      const peak = statusSeries.reduce((best, cur) => (cur.value > best.value ? cur : best), { label: '—', value: 0 });
      return {
        subtitle: `${orders.length} assigned orders · Top ${peak.label} (${peak.value})`,
        series: statusSeries,
        valueType: 'count',
        yAxisLabel: 'Orders Count',
        xAxisLabel: 'Order Status',
      };
    }

    const baseDecGross = MONTHLY_ANALYTICS_SERIES[MONTHLY_ANALYTICS_SERIES.length - 1]?.grossSales || 842000;
    const vendorStoreSales =
      payout?.totalSales || orders.reduce((s, o) => s + resolveVendorOrderAmount(o, books), 0) || 48000;
    const scale = vendorStoreSales / baseDecGross;

    const monthlySeries = MONTHLY_ANALYTICS_SERIES.map((m) => {
      const amt = Math.round((m.grossSales * scale) / 100) * 100;
      return {
        key: m.label,
        label: m.label,
        value: amt,
        displayValue: formatShortINR(amt),
      };
    });
    const peak = monthlySeries.reduce((best, cur) => (cur.value > best.value ? cur : best), { label: 'Dec', value: 0 });
    return {
      subtitle: `${formatINR(vendorStoreSales)} store cumulative · Peak ${peak.label} (${peak.displayValue})`,
      series: monthlySeries,
      valueType: 'currency',
      yAxisLabel: 'Sales (₹)',
      xAxisLabel: 'Months (2026)',
    };
  }, [chartPeriod, books, sortedBooks, orders, payout, q]);

  const handleKeyActivate = (e, action) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  return (
    <div>
      <div className="ad-dash-stack">
        <DashboardHeroBanner
          badgeLeft={vendor?.storeName || 'Leaf & Spine Press'}
          headline="Your bookstore, at a glance."
          ctaLabel="View Orders"
          onCtaClick={() => navigate('/vendor/orders')}
        />

        <div className="ad-kpi-row-4">
          <DashboardKpiTile
            label="Total Books"
            value={totalBooks}
            badge={`${approvedBooks} Live`}
            badgeTone="mint"
            subtext="Store catalog"
            onClick={() => navigate('/vendor/books')}
          />
          <DashboardKpiTile
            label="Total Orders"
            value={totalOrders}
            subtext={`${completedOrders} delivered`}
            ringPercent={fulfillmentPct}
            onClick={() => navigate('/vendor/orders')}
          />
          <DashboardKpiTile
            label="Pending Orders"
            value={pendingOrders}
            icon={Clock}
            badge={pendingOrders > 0 ? 'Dispatch' : 'Clear'}
            badgeTone="dark"
            highlight
            onClick={() => navigate('/vendor/orders', { state: { statusTab: 'Pending' } })}
          />
            <DashboardKpiTile
              label="Available Stock"
              value={`${availableStock}`}
              badge={allLowStockBooks.length > 0 ? `${allLowStockBooks.length} Low` : 'Healthy'}
              badgeTone={allLowStockBooks.length > 0 ? 'amber' : 'mint'}
              subtext="Units ready"
              onClick={() => navigate('/vendor/inventory', { state: { tab: 'available' } })}
            />
        </div>
      </div>

      {q && (
        <div className="ad-search-live-bar">
          <span>
            Sorted live for <strong>“{q}”</strong> · {sortedOrders.length} orders ·{' '}
            {sortedBooks.length} books · {sortedLowStock.length} low-stock alerts (press Enter to jump)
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

      {/* Bar Graph + Top Selling Books, Recent Orders, Low Stock Alerts (dynamically prioritized while searching) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div
          className="ad-dash-bar-row"
          style={{
            marginBottom: 0,
            order: q && sortedBooks.length === 0 && (sortedOrders.length > 0 || sortedLowStock.length > 0) ? 2 : 1,
          }}
        >
        <DashboardPillBarChart
          title="Sales & Order Activity"
          subtitle={chartConfig.subtitle}
          series={chartConfig.series}
          valueType={chartConfig.valueType}
          yAxisLabel={chartConfig.yAxisLabel}
          xAxisLabel={chartConfig.xAxisLabel}
          periods={BAR_PERIODS}
          activePeriod={chartPeriod}
          onPeriodChange={setChartPeriod}
          onBarClick={(item) => {
            if (chartPeriod === 'books' && item.bookId) {
              navigate('/vendor/books', { state: { selectedBookId: item.bookId } });
            } else if (chartPeriod === 'status' && item.status) {
              navigate('/vendor/orders', { state: { statusTab: item.status } });
            } else {
              navigate('/vendor/earnings');
            }
          }}
        />

        <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0, overflow: 'visible' }}>
          <div className="ad-panel__head">
            <div>
              <h2
                className="ad-panel__title-link"
                role="button"
                tabIndex={0}
                onClick={() => navigate('/vendor/books')}
                onKeyDown={(e) => handleKeyActivate(e, () => navigate('/vendor/books'))}
              >
                Top Selling Books
              </h2>
            </div>
          </div>
          <div className="ad-activity-list">
            {sortedBooks.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
                No matching books found for “{q}”.
              </p>
            ) : (
              sortedBooks.map((b) => {
                const qty = Number(b.availableQuantity || 0);
                const stockTone = qty <= 0 ? 'is-out' : qty <= 12 ? 'is-low' : 'is-in';
                const stockText = qty <= 0 ? 'Out of stock' : `${qty} in stock`;
                const openBook = () =>
                  navigate('/vendor/books', { state: { selectedBookId: b.id } });
                return (
                  <motion.div
                    layout
                    transition={{ duration: 0.18 }}
                    key={b.id}
                    className="ad-activity-item ad-activity-item--clickable ad-top-book-item"
                    role="button"
                    tabIndex={0}
                    onClick={openBook}
                    onKeyDown={(e) => handleKeyActivate(e, openBook)}
                  >
                    <div className="ad-book-cell">
                      <img src={b.coverImage} alt={b.bookName} className="ad-book-thumb" />
                      <div>
                        <strong>{b.bookName}</strong>
                        <p>{b.author} · {formatINR(b.vendorPrice ?? b.sellingPrice)}</p>
                      </div>
                    </div>
                    <div className={`ad-stock-mini-pop ${stockTone}`} role="tooltip">
                      <span className="ad-stock-mini-pop__dot" aria-hidden="true" />
                      <span>{stockText}</span>
                      {Number(b.unitsSold || 0) > 0 && (
                        <small>· {b.unitsSold} sold</small>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Recent Orders */}
      <section
        className="ad-panel ad-panel--compact"
        style={{
          marginBottom: 0,
          order: q ? (sortedOrders.length > 0 ? 1 : 3) : 2,
        }}
      >
        <div className="ad-panel__head">
          <div>
            <h2
              className="ad-panel__title-link"
              role="button"
              tabIndex={0}
              onClick={() => navigate('/vendor/orders')}
              onKeyDown={(e) => handleKeyActivate(e, () => navigate('/vendor/orders'))}
            >
              Recent Orders
            </h2>
          </div>
          <button
            type="button"
            className="ad-btn ad-btn--sm ad-btn--ghost"
            onClick={() => navigate('/vendor/orders')}
          >
            All Orders
          </button>
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact ad-table--tight">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Book</th>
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
                sortedOrders.map((o) => {
                  const openOrder = () =>
                    navigate('/vendor/orders', { state: { selectedOrderId: o.orderId } });
                  return (
                    <motion.tr
                      layout
                      transition={{ duration: 0.18 }}
                      key={o.orderId}
                      className="ad-row-clickable"
                      role="button"
                      tabIndex={0}
                      onClick={openOrder}
                      onKeyDown={(e) => handleKeyActivate(e, openOrder)}
                    >
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{o.orderId}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{o.customer}</td>
                      <td>{o.book}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatINR(resolveVendorOrderAmount(o, books))}</td>
                      <td><AdminStatusBadge status={o.orderStatus} /></td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Low Stock Alerts */}
      <section
        className="ad-panel ad-panel--compact"
        style={{
          marginBottom: 0,
          order: q ? (sortedLowStock.length > 0 ? 1 : 4) : 3,
        }}
      >
        <div className="ad-panel__head">
          <div>
            <h2
              className="ad-panel__title-link"
              role="button"
              tabIndex={0}
              onClick={() => navigate('/vendor/inventory', { state: { tab: 'low' } })}
              onKeyDown={(e) =>
                handleKeyActivate(e, () => navigate('/vendor/inventory', { state: { tab: 'low' } }))
              }
            >
              Low Stock Alerts
            </h2>
          </div>
          <button
            type="button"
            className="ad-btn ad-btn--sm ad-btn--pista"
            onClick={() => navigate('/vendor/inventory', { state: { tab: 'low' } })}
          >
            Update Stock
          </button>
        </div>

        <div className="ad-activity-list">
          {sortedLowStock.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
              {q ? `No low-stock titles match “${q}”.` : 'All titles currently have healthy stock levels.'}
            </p>
          ) : (
            sortedLowStock.map((b) => {
              const openInventory = () =>
                navigate('/vendor/inventory', {
                  state: {
                    tab: b.availableQuantity <= 0 ? 'out' : 'low',
                    highlightBookId: b.id,
                  },
                });
              return (
                <motion.div
                  layout
                  transition={{ duration: 0.18 }}
                  key={b.id}
                  className="ad-activity-item is-unread ad-activity-item--clickable"
                  role="button"
                  tabIndex={0}
                  onClick={openInventory}
                  onKeyDown={(e) => handleKeyActivate(e, openInventory)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <AlertTriangle
                      size={16}
                      style={{
                        color:
                          b.availableQuantity <= 0
                            ? 'var(--ad-danger)'
                            : 'var(--ad-warning)',
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <strong>{b.bookName}</strong>
                      <p>ISBN {b.isbn} · {b.category}</p>
                    </div>
                  </div>
                  <AdminStatusBadge
                    status={b.availableQuantity <= 0 ? 'Out of Stock' : 'Low Stock'}
                    label={`${b.availableQuantity} left`}
                  />
                </motion.div>
              );
            })
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
