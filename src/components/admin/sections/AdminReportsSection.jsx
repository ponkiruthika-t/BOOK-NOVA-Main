import React, { useMemo, useState } from 'react';
import { Download, Printer, BarChart3 } from 'lucide-react';
import {
  AdminStatCard,
  AdminSelectMenu,
  exportRowsToCSV,
  exportReportPDF,
} from '../AdminShared';
import { formatINR } from '../../../data/books';
import {
  MONTHLY_ANALYTICS_SERIES,
  FINANCE_PERIOD_SUMMARIES,
} from '../../../data/adminSampleData';

const REPORT_TYPES = [
  { key: 'orders', label: 'Customer Orders' },
  { key: 'vendors', label: 'Vendor Performance' },
  { key: 'book_sales', label: 'Book Sales' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'revenue', label: 'Revenue' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'pnl', label: 'Profit & Loss' },
  { key: 'payouts', label: 'Vendor Payments' },
  { key: 'refunds', label: 'Refunds' },
  { key: 'offers', label: 'Offers Performance' },
];

export function AdminReportsSection({
  orders = [],
  vendors = [],
  books = [],
  payouts = [],
  refunds = [],
  offers = [],
  onShowToast,
}) {
  const [reportKey, setReportKey] = useState('orders');
  const [dateFrom, setDateFrom] = useState('2026-11-01');
  const [dateTo, setDateTo] = useState('2026-12-31');

  const reportSpec = useMemo(() => {
    const monthly = FINANCE_PERIOD_SUMMARIES.monthly;

    switch (reportKey) {
      case 'vendors':
        return {
          title: 'Vendor Performance Report',
          summary: [
            { label: 'Active Stores', value: vendors.filter((v) => v.status === 'active').length },
            { label: 'Combined GMV', value: formatINR(vendors.reduce((s, v) => s + v.totalSales, 0)) },
            { label: 'Total Vendor Orders', value: vendors.reduce((s, v) => s + v.totalOrders, 0) },
            { label: 'Avg Fulfillment SLA', value: '96.5%' },
          ],
          headers: ['Vendor ID', 'Store Name', 'City', 'Books', 'Orders', 'Total Sales', 'Status'],
          rows: vendors.map((v) => [
            v.id,
            v.storeName,
            `${v.city}, ${v.state}`,
            v.totalBooks,
            v.totalOrders,
            formatINR(v.totalSales),
            v.status,
          ]),
        };

      case 'book_sales':
        return {
          title: 'Book Sales Report',
          summary: [
            { label: 'Tracked Titles', value: books.length },
            { label: 'Top Category', value: 'Literary Fiction' },
            { label: 'Catalog Avg Price', value: formatINR(Math.round(books.reduce((s, b) => s + b.sellingPrice, 0) / Math.max(1, books.length))) },
            { label: 'Approved Titles', value: books.filter((b) => b.listingStatus === 'approved').length },
          ],
          headers: ['Book Name', 'Author', 'Vendor', 'Category', 'Price', 'Stock Remaining'],
          rows: books.map((b) => [
            b.bookName,
            b.author,
            b.vendorName,
            b.category,
            formatINR(b.sellingPrice),
            b.availableQuantity,
          ]),
        };

      case 'inventory':
        return {
          title: 'Inventory Stock Report',
          summary: [
            { label: 'Total Units On Hand', value: books.reduce((s, b) => s + Number(b.availableQuantity || 0), 0) },
            { label: 'Low Stock SKUs (<=12)', value: books.filter((b) => b.availableQuantity > 0 && b.availableQuantity <= 12).length },
            { label: 'Out of Stock SKUs', value: books.filter((b) => b.availableQuantity <= 0).length },
            { label: 'In Stock Health', value: `${Math.round((books.filter((b) => b.availableQuantity > 12).length / Math.max(1, books.length)) * 100)}%` },
          ],
          headers: ['Book Name', 'ISBN', 'Vendor', 'Available Qty', 'Stock State', 'Price'],
          rows: books.map((b) => [
            b.bookName,
            b.isbn,
            b.vendorName,
            b.availableQuantity,
            b.availableQuantity <= 0 ? 'Out of Stock' : b.availableQuantity <= 12 ? 'Low Stock' : 'In Stock',
            formatINR(b.sellingPrice),
          ]),
        };

      case 'revenue':
        return {
          title: 'Platform Revenue Report',
          summary: [
            { label: '6-Month Gross GMV', value: formatINR(MONTHLY_ANALYTICS_SERIES.reduce((s, m) => s + m.grossSales, 0)) },
            { label: '6-Month Platform Rev', value: formatINR(MONTHLY_ANALYTICS_SERIES.reduce((s, m) => s + m.platformRevenue, 0)) },
            { label: 'Commission Rate Avg', value: '15.0%' },
            { label: 'Total Orders', value: MONTHLY_ANALYTICS_SERIES.reduce((s, m) => s + m.orders, 0) },
          ],
          headers: ['Month', 'Gross Sales', 'Platform Revenue', 'Orders', 'Avg Order Value'],
          rows: MONTHLY_ANALYTICS_SERIES.map((m) => [
            `${m.label} 2026`,
            formatINR(m.grossSales),
            formatINR(m.platformRevenue),
            m.orders,
            formatINR(Math.round(m.grossSales / m.orders)),
          ]),
        };

      case 'expenses':
        return {
          title: 'Expenses Breakdown Report',
          summary: [
            { label: 'Operational', value: formatINR(monthly.operationalExpenses) },
            { label: 'Marketing', value: formatINR(monthly.marketingExpenses) },
            { label: 'Platform Maint.', value: formatINR(monthly.maintenanceExpenses) },
            { label: 'Other Costs', value: formatINR(monthly.otherExpenses) },
          ],
          headers: ['Month', 'Operational + Infra Expenses', 'Commission Revenue', 'Expense Ratio'],
          rows: MONTHLY_ANALYTICS_SERIES.map((m) => [
            `${m.label} 2026`,
            formatINR(m.expenses),
            formatINR(m.platformRevenue),
            `${Math.round((m.expenses / m.platformRevenue) * 100)}%`,
          ]),
        };

      case 'pnl':
        return {
          title: 'Profit & Loss Statement Report',
          summary: [
            { label: 'Dec Gross Sales', value: formatINR(monthly.grossSales) },
            { label: 'Dec Platform Income', value: formatINR(monthly.commissionRevenue + monthly.otherPlatformIncome) },
            { label: 'Dec Total Expenses', value: formatINR(monthly.operationalExpenses + monthly.marketingExpenses + monthly.maintenanceExpenses + monthly.otherExpenses) },
            { label: 'Dec Net Profit', value: formatINR((monthly.commissionRevenue + monthly.otherPlatformIncome) - (monthly.operationalExpenses + monthly.marketingExpenses + monthly.maintenanceExpenses + monthly.otherExpenses)) },
          ],
          headers: ['Month', 'Platform Income', 'Expenses', 'Net Profit / Loss', 'Margin'],
          rows: MONTHLY_ANALYTICS_SERIES.map((m) => {
            const net = m.platformRevenue - m.expenses;
            return [
              `${m.label} 2026`,
              formatINR(m.platformRevenue),
              formatINR(m.expenses),
              formatINR(net),
              `${Math.round((net / m.platformRevenue) * 100)}%`,
            ];
          }),
        };

      case 'payouts':
        return {
          title: 'Vendor Payments & Settlements Report',
          summary: [
            { label: 'Vendors Tracked', value: payouts.length },
            { label: 'Net Payables', value: formatINR(payouts.reduce((s, p) => s + p.netPayable, 0)) },
            { label: 'Paid to Vendors', value: formatINR(payouts.reduce((s, p) => s + p.alreadyPaid, 0)) },
            { label: 'Pending Dues', value: formatINR(payouts.reduce((s, p) => s + p.pendingPayment, 0)) },
          ],
          headers: ['Vendor', 'Total Sales', 'Commission', 'Net Payable', 'Paid', 'Pending', 'Status'],
          rows: payouts.map((p) => [
            p.vendorName,
            formatINR(p.totalSales),
            formatINR(p.commissionDeduction),
            formatINR(p.netPayable),
            formatINR(p.alreadyPaid),
            formatINR(p.pendingPayment),
            p.paymentStatus,
          ]),
        };

      case 'refunds':
        return {
          title: 'Refund Claims Report',
          summary: [
            { label: 'Total Claims', value: refunds.length },
            { label: 'Pending Review', value: refunds.filter((r) => r.refundStatus === 'Pending').length },
            { label: 'Completed Refunds', value: refunds.filter((r) => r.refundStatus === 'Completed').length },
            { label: 'Total Claimed', value: formatINR(refunds.reduce((s, r) => s + r.refundAmount, 0)) },
          ],
          headers: ['Refund ID', 'Order ID', 'Customer', 'Vendor', 'Amount', 'Date', 'Status'],
          rows: refunds.map((r) => [
            r.refundId,
            r.orderId,
            r.customer,
            r.vendor,
            formatINR(r.refundAmount),
            r.requestDate,
            r.refundStatus,
          ]),
        };

      case 'offers':
        return {
          title: 'Offers & Coupons Performance Report',
          summary: [
            { label: 'Campaigns', value: offers.length },
            { label: 'Active Coupons', value: offers.filter((o) => o.status === 'active').length },
            { label: 'Total Redemptions', value: offers.reduce((s, o) => s + o.usedCount, 0) },
            { label: 'Avg Utilization', value: '48%' },
          ],
          headers: ['Code', 'Title', 'Type', 'Scope', 'Used / Limit', 'Expiry', 'Status'],
          rows: offers.map((o) => [
            o.code,
            o.title,
            o.offerKind,
            `${o.scope}: ${o.targetName}`,
            `${o.usedCount} / ${o.usageLimit}`,
            o.expiryDate,
            o.status,
          ]),
        };

      default: {
        const filteredOrders = orders.filter(
          (o) => (!dateFrom || o.orderDate >= dateFrom) && (!dateTo || o.orderDate <= dateTo)
        );
        return {
          title: 'Customer Orders Report',
          summary: [
            { label: 'Filtered Orders', value: filteredOrders.length },
            { label: 'Filtered Value', value: formatINR(filteredOrders.reduce((s, o) => s + o.orderAmount, 0)) },
            { label: 'Delivered Orders', value: filteredOrders.filter((o) => o.orderStatus === 'Delivered').length },
            { label: 'Cancelled Orders', value: filteredOrders.filter((o) => o.orderStatus === 'Cancelled').length },
          ],
          headers: ['Order ID', 'Date', 'Customer', 'Vendor', 'Book', 'Qty', 'Amount', 'Status'],
          rows: filteredOrders.map((o) => [
            o.orderId,
            o.orderDate,
            o.customer,
            o.vendor,
            o.book,
            o.quantity,
            formatINR(o.orderAmount),
            o.orderStatus,
          ]),
        };
      }
    }
  }, [reportKey, dateFrom, dateTo, orders, vendors, books, payouts, refunds, offers]);

  return (
    <div>
      <div className="ad-kpi-grid">
        {reportSpec.summary.map((s) => (
          <AdminStatCard key={s.label} icon={BarChart3} label={s.label} value={s.value} />
        ))}
      </div>

      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>{reportSpec.title} Data Table</h2>
          <div className="ad-actions-cell">
            <button
              type="button"
              className="ad-btn ad-btn--pista ad-btn--sm"
              onClick={() => {
                exportRowsToCSV(
                  `booknova-${reportKey}-report.csv`,
                  reportSpec.headers,
                  reportSpec.rows
                );
                onShowToast?.(`Exported ${reportSpec.title} as CSV.`);
              }}
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="ad-btn ad-btn--primary ad-btn--sm"
              onClick={() =>
                exportReportPDF(
                  reportSpec.title,
                  `Window: ${dateFrom} to ${dateTo}`,
                  reportSpec.summary,
                  reportSpec.headers,
                  reportSpec.rows
                )
              }
            >
              <Printer size={14} />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <AdminSelectMenu
            label="Select report category"
            icon={BarChart3}
            defaultVal="orders"
            value={reportKey}
            options={REPORT_TYPES.map((rt) => ({ value: rt.key, label: rt.label }))}
            onChange={setReportKey}
          />
          <input
            type="date"
            className="ad-input"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Report start date"
          />
          <span style={{ fontSize: '0.8rem', color: 'var(--ad-text-muted)' }}>to</span>
          <input
            type="date"
            className="ad-input"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Report end date"
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                {reportSpec.headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportSpec.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
