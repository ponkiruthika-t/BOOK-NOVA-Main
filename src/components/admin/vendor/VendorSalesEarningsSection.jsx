import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  Clock,
  RotateCcw,
  Download,
  Calendar,
  CreditCard,
  Eye,
  Award,
  BarChart3,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
  resolveOrderUpiId,
  exportRowsToCSV,
} from '../AdminShared';
import {
  computeYAxisScale,
  formatYAxisTick,
} from '../AdminDashboardVisuals';
import {
  findMatchedVendorBook,
  resolveVendorOrderAmount,
} from './VendorOperationsSections';
import { formatINR } from '../../../data/books';
import { MONTHLY_ANALYTICS_SERIES } from '../../../data/adminSampleData';

const PERFORMANCE_MODES = [
  { key: 'monthly', label: 'Monthly Sales' },
  { key: 'weekly', label: 'Weekly Sales' },
  { key: 'daily', label: 'Daily Sales' },
  { key: 'growth', label: 'Revenue Growth' },
];

const DAILY_SERIES_BASE = [
  { key: '2026-12-07', label: 'Dec 07', factor: 0.13, growth: 6.2, orders: 4 },
  { key: '2026-12-08', label: 'Dec 08', factor: 0.11, growth: -4.1, orders: 3 },
  { key: '2026-12-09', label: 'Dec 09', factor: 0.15, growth: 14.8, orders: 5 },
  { key: '2026-12-10', label: 'Dec 10', factor: 0.19, growth: 16.4, orders: 7 },
  { key: '2026-12-11', label: 'Dec 11', factor: 0.22, growth: 12.9, orders: 8 },
  { key: '2026-12-12', label: 'Dec 12', factor: 0.14, growth: 4.5, orders: 5 },
  { key: '2026-12-13', label: 'Dec 13', factor: 0.18, growth: 11.2, orders: 6 },
];

const WEEKLY_SERIES_BASE = [
  { key: 'W1', label: 'Wk 1', factor: 0.19, growth: 5.4, orders: 18 },
  { key: 'W2', label: 'Wk 2', factor: 0.23, growth: 11.8, orders: 22 },
  { key: 'W3', label: 'Wk 3', factor: 0.21, growth: -3.2, orders: 20 },
  { key: 'W4', label: 'Wk 4', factor: 0.27, growth: 14.6, orders: 26 },
  { key: 'W5', label: 'Wk 5', factor: 0.31, growth: 12.1, orders: 29 },
  { key: 'W6', label: 'Wk 6', factor: 0.35, growth: 13.4, orders: 34 },
];

const handleKeyActivate = (e, action) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    action();
  }
};

const formatCompactINR = (n) => {
  const num = Number(n || 0);
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${Math.round(num / 1000)}k`;
  return formatINR(num);
};

export function VendorSalesEarningsSection({
  vendor,
  payout,
  orders = [],
  books = [],
  refunds = [],
  onShowToast,
}) {
  const navigate = useNavigate();

  // Analytics filter state
  const [perfMode, setPerfMode] = useState('monthly'); // 'monthly' | 'weekly' | 'daily' | 'growth'
  const [timeRange, setTimeRange] = useState('default'); // 'default' | 'custom'
  const [customRange, setCustomRange] = useState({ from: '2026-12-01', to: '2026-12-13' });
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [chartLoading, setChartLoading] = useState(false);
  const loadTimerRef = useRef(null);

  // Sales History filters
  const [salesSearch, setSalesSearch] = useState('');
  const [salesDateFilter, setSalesDateFilter] = useState('all');
  const [salesPaymentFilter, setSalesPaymentFilter] = useState('All');
  const [salesCustomDates, setSalesCustomDates] = useState({ from: '2026-12-01', to: '2026-12-31' });
  const [salesPage, setSalesPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current);
    };
  }, []);

  const triggerChartUpdate = (updater) => {
    setChartLoading(true);
    setHoveredIdx(null);
    updater();
    if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current);
    loadTimerRef.current = window.setTimeout(() => {
      setChartLoading(false);
    }, 150);
  };

  // Consistent financial aggregates
  const commissionRate = vendor?.commissionRate || payout?.commissionRate || 14;
  const totalSales =
    payout?.totalSales ??
    orders.reduce((s, o) => s + resolveVendorOrderAmount(o, books), 0);
  const commissionAmount =
    payout?.commissionDeduction ?? Math.round(totalSales * (commissionRate / 100));
  const totalRefunds = refunds.reduce(
    (s, r) => s + Number(r.refundAmount || 0),
    0
  );
  const otherCharges = totalSales > 0 ? Math.round(totalSales * 0.008) : 0;
  const totalNetEarnings = Math.max(
    0,
    totalSales - commissionAmount - totalRefunds - otherCharges
  );
  const pendingPayout = payout?.pendingPayment ?? 0;
  const takeHomePct = totalSales > 0 ? Math.round((totalNetEarnings / totalSales) * 100) : 0;

  // Build interactive analytics series based on selected mode & time filter
  const chartData = useMemo(() => {
    const netRatio = 1 - commissionRate / 100 - 0.008;
    const decBaseline = Math.max(12000, Math.round(totalSales * 0.24));

    if (timeRange === 'custom') {
      if (!customRange.from || !customRange.to || customRange.from > customRange.to) {
        return { points: [], emptyReason: 'Select a valid start and end date range.' };
      }
    }

    if (perfMode === 'daily' || timeRange === 'custom') {
      const points = DAILY_SERIES_BASE.filter((d) => {
        if (timeRange !== 'custom') return true;
        return d.key >= customRange.from && d.key <= customRange.to;
      }).map((d) => {
        const orderMatches = orders
          .filter((o) => o.orderDate === d.key)
          .reduce((s, o) => s + resolveVendorOrderAmount(o, books), 0);
        const gross = Math.max(orderMatches, Math.round(decBaseline * d.factor * 0.45));
        const net = Math.round(gross * netRatio);
        return {
          key: d.key,
          label: d.label,
          gross,
          net,
          growth: d.growth,
          orders: d.orders,
        };
      });
      return {
        points,
        emptyReason: points.length === 0 ? 'No daily sales points inside this custom range.' : '',
      };
    }

    if (perfMode === 'weekly') {
      const points = WEEKLY_SERIES_BASE.map((w) => {
        const gross = Math.round(decBaseline * w.factor);
        const net = Math.round(gross * netRatio);
        return {
          key: w.key,
          label: w.label,
          gross,
          net,
          growth: w.growth,
          orders: w.orders,
        };
      });
      return { points, emptyReason: '' };
    }

    // Default Monthly / Growth (Jul - Dec)
    const baseDecGross =
      MONTHLY_ANALYTICS_SERIES[MONTHLY_ANALYTICS_SERIES.length - 1]?.grossSales || 842000;
    const scale = totalSales / baseDecGross;

    const points = MONTHLY_ANALYTICS_SERIES.map((m, idx) => {
      const prev = MONTHLY_ANALYTICS_SERIES[idx - 1];
      const gross = Math.max(4200, Math.round((m.grossSales * scale) / 100) * 100);
      const net = Math.round(gross * netRatio);
      const growthPct = prev
        ? Number((((m.grossSales - prev.grossSales) / prev.grossSales) * 100).toFixed(1))
        : 7.4;
      return {
        key: m.label,
        label: m.label,
        gross,
        net,
        growth: growthPct,
        orders: Math.max(14, Math.round(m.orders * 0.085)),
      };
    });
    return { points, emptyReason: '' };
  }, [perfMode, timeRange, customRange, totalSales, commissionRate, orders, books]);

  const isGrowthMode = perfMode === 'growth';
  const yMaxRaw = useMemo(() => {
    if (chartData.points.length === 0) return 0;
    if (isGrowthMode) {
      return Math.max(5, ...chartData.points.map((p) => Math.abs(p.growth)));
    }
    return Math.max(0, ...chartData.points.map((p) => p.gross));
  }, [chartData.points, isGrowthMode]);

  const { axisMax, ticks: yTicks } = useMemo(() => {
    if (isGrowthMode) {
      const step = Math.max(4, Math.ceil(yMaxRaw / 4 / 2) * 2);
      const max = step * 4;
      return {
        axisMax: max,
        ticks: [4, 3, 2, 1, 0].map((m) => ({
          value: m * step,
          label: `${m * step}%`,
        })),
      };
    }
    return computeYAxisScale(yMaxRaw, 'currency');
  }, [yMaxRaw, isGrowthMode]);

  // Top Performing Books derived strictly using vendor price
  const topPerformingBooks = useMemo(() => {
    return [...books]
      .map((b) => {
        const unitPrice = Number(b.vendorPrice ?? b.sellingPrice ?? 0);
        const unitsSold = Number(b.unitsSold || 0);
        return {
          ...b,
          unitPrice,
          unitsSold,
          totalRevenue: unitPrice * unitsSold,
        };
      })
      .sort((a, b) => b.totalRevenue - a.totalRevenue || b.unitsSold - a.unitsSold)
      .slice(0, 4);
  }, [books]);

  // Filtered Sales History records
  const enrichedSales = useMemo(() => {
    const q = salesSearch.trim().toLowerCase();
    const refNow = new Date('2026-12-13T23:59:59');
    return orders
      .map((o) => {
        const gross = resolveVendorOrderAmount(o, books);
        const rowCommission = Math.round(gross * (commissionRate / 100));
        const net = o.paymentStatus === 'Refunded' ? 0 : Math.max(0, gross - rowCommission);
        return {
          ...o,
          gross,
          rowCommission,
          net,
          matchedBook: findMatchedVendorBook(o, books),
        };
      })
      .filter((o) => {
        if (salesPaymentFilter !== 'All' && o.paymentStatus !== salesPaymentFilter) return false;
        if (salesDateFilter === 'custom') {
          if (salesCustomDates.from && o.orderDate < salesCustomDates.from) return false;
          if (salesCustomDates.to && o.orderDate > salesCustomDates.to) return false;
        } else if (salesDateFilter !== 'all') {
          const d = new Date(o.orderDate);
          const diffDays = (refNow - d) / (1000 * 60 * 60 * 24);
          if (salesDateFilter === 'today' && diffDays > 2.5) return false;
          if (salesDateFilter === '7d' && diffDays > 7) return false;
          if (salesDateFilter === '30d' && diffDays > 30) return false;
          if (salesDateFilter === '6m' && diffDays > 183) return false;
        }
        if (!q) return true;
        return (
          o.orderId.toLowerCase().includes(q) ||
          o.book.toLowerCase().includes(q) ||
          o.customer.toLowerCase().includes(q) ||
          o.orderDate.toLowerCase().includes(q)
        );
      });
  }, [
    orders,
    books,
    commissionRate,
    salesSearch,
    salesPaymentFilter,
    salesDateFilter,
    salesCustomDates,
  ]);

  const salesPageSize = 4;
  const pagedSales = enrichedSales.slice(
    (salesPage - 1) * salesPageSize,
    salesPage * salesPageSize
  );

  const handleExportCsv = () => {
    const headers = [
      'Order ID',
      'Book Sold',
      'Quantity',
      'Order Date',
      'Gross Sale (INR)',
      'Net Amount (INR)',
      'Payment Status',
    ];
    const rows = enrichedSales.map((o) => [
      o.orderId,
      o.book,
      o.quantity,
      o.orderDate,
      o.gross,
      o.net,
      o.paymentStatus,
    ]);
    exportRowsToCSV(
      `${(vendor?.storeName || 'store').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-sales-earnings.csv`,
      headers,
      rows
    );
    onShowToast?.(`Exported ${enrichedSales.length} displayed sales records to CSV.`);
  };

  const selectedBookForSalesOrder = selectedOrder?.matchedBook;

  return (
    <div className="ad-earnings-page">
      {/* 2. Earnings Overview Cards */}
      <div className="ad-kpi-strip-3">
        <button
          type="button"
          className="ad-tile-card is-clickable"
          onClick={() =>
            document
              .getElementById('vendor-sales-history')
              ?.scrollIntoView({ behavior: 'smooth' })
          }
        >
          <div className="ad-tile-card__main">
            <div className="ad-tile-card__top">
              <span className="ad-tile-card__label">Total Net Earnings</span>
              <span className="ad-tile-icon" aria-hidden="true">
                <Wallet size={16} strokeWidth={2} />
              </span>
            </div>
            <div className="ad-tile-card__bottom">
              <div className="ad-tile-card__value">{formatINR(totalNetEarnings)}</div>
              <span className="ad-tile-card__sub">After deductions ({takeHomePct}% take-home)</span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="ad-tile-card is-clickable"
          onClick={() => navigate('/vendor/payments')}
        >
          <div className="ad-tile-card__main">
            <div className="ad-tile-card__top">
              <span className="ad-tile-card__label">Pending Payout</span>
              <span className="ad-tile-icon" aria-hidden="true">
                <Clock size={16} strokeWidth={2} />
              </span>
            </div>
            <div className="ad-tile-card__bottom">
              <div className="ad-tile-card__value">{formatINR(pendingPayout)}</div>
              <span className="ad-tile-card__sub">Awaiting settlement</span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="ad-tile-card is-clickable"
          onClick={() => navigate('/vendor/payments')}
        >
          <div className="ad-tile-card__main">
            <div className="ad-tile-card__top">
              <span className="ad-tile-card__label">Total Refunds</span>
              <span className="ad-tile-icon" aria-hidden="true">
                <RotateCcw size={16} strokeWidth={2} />
              </span>
            </div>
            <div className="ad-tile-card__bottom">
              <div className="ad-tile-card__value">{formatINR(totalRefunds)}</div>
              <span className="ad-tile-card__sub">
                {refunds.length} {refunds.length === 1 ? 'refund claim' : 'refund claims'}
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* 3. Sales Performance + 4. Earnings Breakdown */}
      <div className="ad-earnings-analytics-grid">
        <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
          <div className="ad-panel__head">
            <div>
              <h2>Sales Performance</h2>
            </div>

            <div className="ad-seg-pills" role="tablist" aria-label="Sales performance metric">
              {PERFORMANCE_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  aria-selected={perfMode === m.key}
                  className={`ad-seg-pill ${perfMode === m.key ? 'is-active' : ''}`}
                  onClick={() => triggerChartUpdate(() => setPerfMode(m.key))}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ad-earnings-filter-bar">
            <div className="ad-time-pills" role="group" aria-label="Custom date range toggle">
              <button
                type="button"
                className={`ad-time-pill ${timeRange === 'custom' ? 'is-active' : ''}`}
                onClick={() =>
                  triggerChartUpdate(() =>
                    setTimeRange((prev) => (prev === 'custom' ? 'default' : 'custom'))
                  )
                }
              >
                Custom Date Range
              </button>
            </div>

            <div className="ad-chart-legend-inline">
              {isGrowthMode ? (
                <span className="ad-legend-item">
                  <i style={{ backgroundColor: '#173226' }} />
                  <span>Revenue Growth (%)</span>
                </span>
              ) : (
                <>
                  <span className="ad-legend-item">
                    <i style={{ backgroundColor: '#173226' }} />
                    <span>Gross Sales</span>
                  </span>
                  <span className="ad-legend-item">
                    <i style={{ backgroundColor: '#6c8072' }} />
                    <span>Net Earnings</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {timeRange === 'custom' && (
            <div className="ad-custom-range-row">
              <label>
                <span>From</span>
                <input
                  type="date"
                  className="ad-input"
                  value={customRange.from}
                  onChange={(e) =>
                    triggerChartUpdate(() =>
                      setCustomRange((prev) => ({ ...prev, from: e.target.value }))
                    )
                  }
                />
              </label>
              <label>
                <span>To</span>
                <input
                  type="date"
                  className="ad-input"
                  value={customRange.to}
                  onChange={(e) =>
                    triggerChartUpdate(() =>
                      setCustomRange((prev) => ({ ...prev, to: e.target.value }))
                    )
                  }
                />
              </label>
            </div>
          )}

          {chartLoading ? (
            <div className="ad-chart-skeleton" role="status" aria-label="Updating sales analytics">
              <div className="ad-chart-skeleton__bars">
                {[58, 72, 48, 86, 65, 92].map((h, i) => (
                  <span key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
              <span className="ad-chart-skeleton__lbl">Updating chart view...</span>
            </div>
          ) : chartData.points.length === 0 ? (
            <div className="ad-empty-box">
              <BarChart3 size={22} />
              <p>{chartData.emptyReason || 'No sales records found for this date window.'}</p>
              <button
                type="button"
                className="ad-btn ad-btn--sm ad-btn--pista"
                onClick={() =>
                  triggerChartUpdate(() => {
                    setTimeRange('default');
                    setPerfMode('monthly');
                  })
                }
              >
                <RefreshCw size={13} />
                <span>Reset Time Filter</span>
              </button>
            </div>
          ) : (
            <div className="ad-xy-chart">
              <div className="ad-xy-y-title">
                {isGrowthMode ? 'Growth Rate (%)' : 'Amount (₹)'}
              </div>

              <div className="ad-xy-grid">
                <div className="ad-y-axis" aria-hidden="true">
                  {yTicks.map((t, idx) => (
                    <span
                      key={t.label}
                      className="ad-y-tick"
                      style={{ top: `${(idx / (yTicks.length - 1)) * 100}%` }}
                    >
                      {t.label}
                    </span>
                  ))}
                </div>

                <div className="ad-xy-plot-col">
                  <div className="ad-xy-plot">
                    {yTicks.map((t, idx) => (
                      <span
                        key={t.label}
                        className={`ad-xy-gridline ${idx === yTicks.length - 1 ? 'is-zero' : ''}`}
                        style={{ top: `${(idx / (yTicks.length - 1)) * 100}%` }}
                        aria-hidden="true"
                      />
                    ))}

                    <div className="ad-xy-bars">
                      {chartData.points.map((pt, idx) => {
                        const grossPct = isGrowthMode
                          ? Math.min(100, Math.max(4, (Math.abs(pt.growth) / Math.max(1, axisMax)) * 100))
                          : Math.min(100, Math.max(4, (pt.gross / Math.max(1, axisMax)) * 100));
                        const netPct = Math.min(
                          100,
                          Math.max(4, (pt.net / Math.max(1, axisMax)) * 100)
                        );
                        const isHovered = hoveredIdx === idx;
                        return (
                          <div
                            key={pt.key}
                            className={`ad-xy-bar-col ad-xy-bar-group ${isHovered ? 'is-active' : ''}`}
                            tabIndex={0}
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            onFocus={() => setHoveredIdx(idx)}
                            onBlur={() => setHoveredIdx(null)}
                          >
                            {isHovered && (
                              <div className="ad-chart-tooltip" role="tooltip">
                                <strong>{pt.label}</strong>
                                {isGrowthMode ? (
                                  <span>
                                    Growth: {pt.growth >= 0 ? `+${pt.growth}%` : `${pt.growth}%`}
                                  </span>
                                ) : (
                                  <>
                                    <span>Gross: {formatINR(pt.gross)}</span>
                                    <span>Net: {formatINR(pt.net)}</span>
                                  </>
                                )}
                                <small>{pt.orders} orders</small>
                              </div>
                            )}

                            <div className="ad-xy-bar-slot ad-xy-bar-slot--dual">
                              {isGrowthMode ? (
                                <div
                                  className={`ad-xy-bar-fill ${
                                    pt.growth < 0 ? 'is-negative' : 'is-peak'
                                  }`}
                                  style={{ height: `${grossPct}%` }}
                                >
                                  <span className="ad-xy-bar-val">
                                    {pt.growth >= 0 ? `+${pt.growth}%` : `${pt.growth}%`}
                                  </span>
                                </div>
                              ) : (
                                <>
                                  <div
                                    className="ad-xy-bar-fill is-peak"
                                    style={{ height: `${grossPct}%` }}
                                    title={`Gross: ${formatINR(pt.gross)}`}
                                  >
                                    <span className="ad-xy-bar-val">
                                      {formatCompactINR(pt.gross)}
                                    </span>
                                  </div>
                                  <div
                                    className="ad-xy-bar-fill is-secondary"
                                    style={{ height: `${netPct}%` }}
                                    title={`Net: ${formatINR(pt.net)}`}
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="ad-x-axis">
                    {chartData.points.map((pt) => (
                      <span key={pt.key} className="ad-x-tick" title={pt.label}>
                        {pt.label}
                      </span>
                    ))}
                  </div>

                  <div className="ad-x-axis-title">
                    {perfMode === 'daily' || timeRange === '7d'
                      ? 'Days'
                      : perfMode === 'weekly' || timeRange === '30d'
                      ? 'Weeks'
                      : 'Months'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 4. Earnings Breakdown Card */}
        <section
          id="vendor-earnings-breakdown"
          className="ad-panel ad-panel--compact ad-breakdown-card"
          style={{ marginBottom: 0 }}
        >
          <div className="ad-panel__head">
            <h2>Earnings Breakdown</h2>
            <span className="ad-hero-chip ad-hero-chip--white">
              {vendor?.storeName || 'Store Ledger'}
            </span>
          </div>

          <div className="ad-breakdown-list">
            <div className="ad-breakdown-row">
              <div>
                <strong>Gross Sales</strong>
                <span>Total customer order value at store pricing</span>
              </div>
              <strong className="ad-amt-pos">+{formatINR(totalSales)}</strong>
            </div>

            <div className="ad-breakdown-row">
              <div>
                <strong>BookNova Commission ({commissionRate}%)</strong>
                <span>Marketplace platform &amp; curation fee</span>
              </div>
              <strong className="ad-amt-deduct">-{formatINR(commissionAmount)}</strong>
            </div>

            <div className="ad-breakdown-row">
              <div>
                <strong>Refund Deductions</strong>
                <span>Approved &amp; pending customer returns</span>
              </div>
              <strong className="ad-amt-deduct">-{formatINR(totalRefunds)}</strong>
            </div>

            <div className="ad-breakdown-row">
              <div>
                <strong>Other Charges</strong>
                <span>Payment gateway &amp; settlement handling</span>
              </div>
              <strong className="ad-amt-deduct">-{formatINR(otherCharges)}</strong>
            </div>
          </div>

          <div className="ad-breakdown-net">
            <div>
              <span>Total Net Earnings</span>
              <small>Net take-home balance ({takeHomePct}%)</small>
            </div>
            <strong>{formatINR(totalNetEarnings)}</strong>
          </div>
        </section>
      </div>

      {/* 7. Top Performing Books */}
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Top Performing Books</h2>
        </div>

        {topPerformingBooks.length === 0 ? (
          <div className="ad-empty-box ad-empty-box--compact">
            <Award size={20} />
            <p>No book sales recorded for your catalog yet.</p>
          </div>
        ) : (
          <div className="ad-top-books-grid">
            {topPerformingBooks.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                className="ad-top-perf-card"
                onClick={() => navigate('/vendor/books', { state: { selectedBookId: b.id } })}
              >
                <span className="ad-rank-badge">#{idx + 1}</span>
                <img src={b.coverImage} alt={b.bookName} className="ad-top-perf-cover" />
                <div className="ad-top-perf-meta">
                  <strong>{b.bookName}</strong>
                  <span>{b.author}</span>
                  <div className="ad-top-perf-stats">
                    <span>{b.unitsSold} units sold</span>
                    <strong>{formatINR(b.totalRevenue)}</strong>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 5. Enhanced Sales History Table */}
      <section id="vendor-sales-history" className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
        <div className="ad-panel__head">
          <h2
            className="ad-panel__title-link"
            role="button"
            tabIndex={0}
            onClick={() => navigate('/vendor/orders')}
            onKeyDown={(e) => handleKeyActivate(e, () => navigate('/vendor/orders'))}
          >
            Sales History ({enrichedSales.length})
          </h2>
          <div className="ad-actions-cell">
            <button
              type="button"
              className="ad-btn ad-btn--sm ad-btn--pista"
              onClick={handleExportCsv}
              disabled={enrichedSales.length === 0}
            >
              <Download size={13} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Search Order ID or book title..."
            value={salesSearch}
            onChange={(e) => {
              setSalesSearch(e.target.value);
              setSalesPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter sales by date"
            icon={Calendar}
            defaultVal="all"
            value={salesDateFilter}
            options={[
              { value: 'all', label: 'All Dates' },
              { value: 'today', label: 'Today' },
              { value: '7d', label: 'Last 7 Days' },
              { value: '30d', label: 'Last 30 Days' },
              { value: '6m', label: 'Last 6 Months' },
              { value: 'custom', label: 'Custom Range' },
            ]}
            onChange={(val) => {
              setSalesDateFilter(val);
              setSalesPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter by payment status"
            icon={CreditCard}
            defaultVal="All"
            value={salesPaymentFilter}
            options={[
              { value: 'All', label: 'All Payment Statuses' },
              { value: 'Paid', label: 'Paid' },
              { value: 'Pending', label: 'Pending' },
              { value: 'Refunded', label: 'Refunded' },
            ]}
            onChange={(val) => {
              setSalesPaymentFilter(val);
              setSalesPage(1);
            }}
          />
        </div>

        {salesDateFilter === 'custom' && (
          <div className="ad-custom-range-row" style={{ marginBottom: '0.75rem' }}>
            <label>
              <span>From</span>
              <input
                type="date"
                className="ad-input"
                value={salesCustomDates.from}
                onChange={(e) => {
                  setSalesCustomDates((p) => ({ ...p, from: e.target.value }));
                  setSalesPage(1);
                }}
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                className="ad-input"
                value={salesCustomDates.to}
                onChange={(e) => {
                  setSalesCustomDates((p) => ({ ...p, to: e.target.value }));
                  setSalesPage(1);
                }}
              />
            </label>
          </div>
        )}

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Book Sold</th>
                <th>Quantity</th>
                <th>Order Date</th>
                <th>Payment Status</th>
                <th className="ad-th-actions">Details</th>
              </tr>
            </thead>
            <tbody>
              {pagedSales.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '1.6rem' }}>
                    <div className="ad-empty-inline">
                      <span>No sales records match your filters.</span>
                      <button
                        type="button"
                        className="ad-btn ad-btn--sm ad-btn--ghost"
                        onClick={() => {
                          setSalesSearch('');
                          setSalesDateFilter('all');
                          setSalesPaymentFilter('All');
                          setSalesPage(1);
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                pagedSales.map((o) => (
                  <tr
                    key={o.orderId}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setSelectedOrder(o);
                    }}
                  >
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <strong>{o.orderId}</strong>
                    </td>
                    <td>
                      {o.matchedBook ? (
                        <button
                          type="button"
                          className="ad-book-link"
                          onClick={() =>
                            navigate('/vendor/books', {
                              state: { selectedBookId: o.matchedBook.id },
                            })
                          }
                        >
                          {o.book}
                        </button>
                      ) : (
                        o.book
                      )}
                    </td>
                    <td>{o.quantity}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{o.orderDate}</td>
                    <td>
                      <AdminStatusBadge status={o.paymentStatus} />
                    </td>
                    <td className="ad-td-actions">
                      <div className="ad-actions-cell ad-actions-cell--center">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => setSelectedOrder(o)}
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={salesPage}
          pageSize={salesPageSize}
          totalItems={enrichedSales.length}
          onPageChange={setSalesPage}
        />
      </section>

      {/* Order Earnings Details Modal */}
      <AdminModal
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Order Earnings · ${selectedOrder.orderId}` : ''}
        subtitle={
          selectedOrder
            ? `${selectedOrder.orderDate} · ${selectedOrder.customer}`
            : ''
        }
        onClose={() => setSelectedOrder(null)}
        maxWidth={560}
        footer={
          selectedOrder && (
            <>
              <button
                type="button"
                className="ad-btn ad-btn--ghost"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => {
                  const oid = selectedOrder.orderId;
                  setSelectedOrder(null);
                  navigate('/vendor/orders', { state: { selectedOrderId: oid } });
                }}
              >
                <span>Open in Order Management</span>
                <ArrowRight size={14} />
              </button>
            </>
          )
        }
      >
        {selectedOrder && (
          <div className="ad-detail-kv">
            <div>
              <span>Book Sold</span>
              <strong>
                {selectedBookForSalesOrder ? (
                  <button
                    type="button"
                    className="ad-book-link"
                    onClick={() => {
                      setSelectedOrder(null);
                      navigate('/vendor/books', {
                        state: { selectedBookId: selectedBookForSalesOrder.id },
                      });
                    }}
                  >
                    {selectedOrder.book}
                  </button>
                ) : (
                  selectedOrder.book
                )}
              </strong>
            </div>
            <div>
              <span>Quantity</span>
              <strong>{selectedOrder.quantity}</strong>
            </div>
            <div>
              <span>Amount</span>
              <strong>{formatINR(selectedOrder.gross)}</strong>
            </div>
            <div>
              <span>Payment Status</span>
              <AdminStatusBadge status={selectedOrder.paymentStatus} />
            </div>
            <div>
              <span>Payment Method</span>
              <strong>{selectedOrder.paymentMethod}</strong>
            </div>
            <div>
              <span>UPI ID</span>
              <strong>{resolveOrderUpiId(selectedOrder)}</strong>
            </div>
            <div>
              <span>Customer Name</span>
              <strong>{selectedOrder.customer}</strong>
            </div>
            <div>
              <span>Delivery Status</span>
              <AdminStatusBadge status={selectedOrder.orderStatus} />
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
