import React, { useMemo, useState } from 'react';
import {
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Wallet,
  Plus,
  Calendar,
  BarChart3,
  Eye,
} from 'lucide-react';
import {
  AdminStatCard,
  AdminStatusBadge,
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';
import { FINANCE_PERIOD_SUMMARIES } from '../../../data/adminSampleData';

export function AdminFinanceSection({
  transactions = [],
  onAddExpense,
}) {
  const [period, setPeriod] = useState('monthly'); // 'daily' | 'monthly' | 'quarterly' | 'yearly'
  const [dateFrom, setDateFrom] = useState('2026-12-01');
  const [dateTo, setDateTo] = useState('2026-12-31');
  const [txFilter, setTxFilter] = useState('');
  const [page, setPage] = useState(1);
  const [detailTx, setDetailTx] = useState(null);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [expenseModal, setExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    party: '',
    category: 'Operational Expenses',
    amount: '',
    date: '2026-12-11',
  });

  const data = FINANCE_PERIOD_SUMMARIES[period] || FINANCE_PERIOD_SUMMARIES.monthly;

  const platformIncome = data.commissionRevenue + data.otherPlatformIncome;
  const totalExpenses =
    data.operationalExpenses +
    data.marketingExpenses +
    data.maintenanceExpenses +
    data.otherExpenses;
  const grossProfit = data.grossSales - data.vendorEarnings;
  const netProfit = platformIncome - totalExpenses;
  const totalLoss = netProfit < 0 ? Math.abs(netProfit) : 0;

  const filteredTx = useMemo(() => {
    const q = txFilter.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.party.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q)
      );
    });
  }, [transactions, dateFrom, dateTo, txFilter]);

  const pageSize = 6;
  const pagedTx = filteredTx.slice((page - 1) * pageSize, page * pageSize);

  const handleSaveExpense = (e) => {
    e.preventDefault();
    if (!expenseForm.party.trim() || Number(expenseForm.amount) <= 0) return;
    onAddExpense?.({
      id: `TXN-${Math.floor(90500 + Math.random() * 400)}`,
      date: expenseForm.date,
      type: expenseForm.category,
      party: expenseForm.party.trim(),
      category: expenseForm.category,
      amount: Number(expenseForm.amount),
      flow: 'out',
      status: 'Paid',
    });
    setExpenseForm({ party: '', category: 'Operational Expenses', amount: '', date: '2026-12-11' });
    setExpenseModal(false);
  };

  return (
    <div>
      {/* Clean 4-Card Summary Row */}
      <div className="ad-kpi-grid">
        <AdminStatCard
          icon={TrendingUp}
          label="Total Gross Sales"
          value={formatINR(data.grossSales)}
          subtext={data.label}
          tone="forest"
        />
        <AdminStatCard
          icon={IndianRupee}
          label="Platform Commission"
          value={formatINR(data.commissionRevenue)}
          subtext={`+${formatINR(data.otherPlatformIncome)} other income`}
          tone="pista"
        />
        <AdminStatCard
          icon={TrendingDown}
          label="Total Expenses"
          value={formatINR(totalExpenses)}
          subtext={`Vendor paid: ${formatINR(data.paidToVendors)}`}
        />
        <AdminStatCard
          icon={Wallet}
          label={totalLoss > 0 ? 'Net Loss' : 'Net Profit'}
          value={formatINR(totalLoss > 0 ? totalLoss : netProfit)}
          subtext={`Gross profit: ${formatINR(grossProfit)}`}
          tone="pista"
        />
      </div>

      {/* Transaction History Ledger */}
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Transaction History Ledger</h2>
          <div className="ad-actions-cell">
            <button
              type="button"
              className="ad-btn ad-btn--pista ad-btn--sm"
              onClick={() => setBreakdownOpen(true)}
            >
              <BarChart3 size={13} />
              <span>Full Breakdown</span>
            </button>
            <button
              type="button"
              className="ad-btn ad-btn--primary ad-btn--sm"
              onClick={() => setExpenseModal(true)}
            >
              <Plus size={14} />
              <span>Record Expense</span>
            </button>
          </div>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Filter by TXN ID, party, type, or category..."
            value={txFilter}
            onChange={(e) => {
              setTxFilter(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Select period summary"
            icon={Calendar}
            defaultVal="monthly"
            value={period}
            options={[
              { value: 'daily', label: 'Daily Summary' },
              { value: 'monthly', label: 'Monthly Summary' },
              { value: 'quarterly', label: 'Quarterly Summary' },
              { value: 'yearly', label: 'Yearly Summary' },
            ]}
            onChange={setPeriod}
          />

          <input
            type="date"
            className="ad-input"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
          />
          <input
            type="date"
            className="ad-input"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Date</th>
                <th>Type</th>
                <th>Counterparty</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedTx.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No transactions match this filter range.
                  </td>
                </tr>
              ) : (
                pagedTx.map((tx) => (
                  <tr
                    key={tx.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setDetailTx(tx);
                    }}
                  >
                    <td><strong>{tx.id}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{tx.date}</td>
                    <td>{tx.type}</td>
                    <td>{tx.party}</td>
                    <td>{tx.category}</td>
                    <td
                      style={{
                        fontWeight: 700,
                        color: tx.flow === 'in' ? 'var(--ad-success)' : 'var(--ad-text)',
                      }}
                    >
                      {tx.flow === 'in' ? '+' : '-'}{formatINR(tx.amount)}
                    </td>
                    <td><AdminStatusBadge status={tx.status} /></td>
                    <td>
                      <button
                        type="button"
                        className="ad-btn ad-btn--sm ad-btn--ghost"
                        onClick={() => setDetailTx(tx)}
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          pageSize={pageSize}
          totalItems={filteredTx.length}
          onPageChange={setPage}
        />
      </section>

      <AdminModal
        open={breakdownOpen}
        title={`Financial Summary Breakdown · ${data.label}`}
        subtitle="Complete revenue, vendor payables, operating expenses, and net profit ledger"
        onClose={() => setBreakdownOpen(false)}
        maxWidth={680}
      >
        <div>
          <div className="ad-toolbar" style={{ marginBottom: '0.85rem' }}>
            <input
              type="date"
              className="ad-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
            />
            <input
              type="date"
              className="ad-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
            />
          </div>
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div><span>Total Gross Sales</span><strong>{formatINR(data.grossSales)}</strong></div>
            <div><span>Customer Payments</span><strong>{formatINR(data.customerPayments)}</strong></div>
            <div><span>Commission Revenue</span><strong>{formatINR(data.commissionRevenue)}</strong></div>
            <div><span>Other Platform Income</span><strong>{formatINR(data.otherPlatformIncome)}</strong></div>
            <div><span>Total Vendor Earnings</span><strong>{formatINR(data.vendorEarnings)}</strong></div>
            <div><span>Total Vendor Payables</span><strong>{formatINR(data.vendorPayables)}</strong></div>
            <div><span>Paid to Vendors</span><strong>{formatINR(data.paidToVendors)}</strong></div>
            <div><span>Pending Vendor Payments</span><strong>{formatINR(data.pendingVendorPayments)}</strong></div>
            <div><span>Operational Expenses</span><strong>{formatINR(data.operationalExpenses)}</strong></div>
            <div><span>Marketing Expenses</span><strong>{formatINR(data.marketingExpenses)}</strong></div>
            <div><span>Platform Maintenance</span><strong>{formatINR(data.maintenanceExpenses)}</strong></div>
            <div><span>Other Business Expenses</span><strong>{formatINR(data.otherExpenses)}</strong></div>
            <div><span>Gross Profit</span><strong>{formatINR(grossProfit)}</strong></div>
            <div><span>Net Profit / (Loss)</span><strong>{formatINR(netProfit)}</strong></div>
          </div>
        </div>
      </AdminModal>

      <AdminModal
        open={Boolean(detailTx)}
        title={detailTx ? `Transaction · ${detailTx.id}` : ''}
        subtitle={detailTx ? `Recorded ${detailTx.date}` : ''}
        onClose={() => setDetailTx(null)}
        maxWidth={500}
      >
        {detailTx && (
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div><span>Transaction ID</span><strong>{detailTx.id}</strong></div>
            <div><span>Date</span><strong>{detailTx.date}</strong></div>
            <div><span>Type</span><strong>{detailTx.type}</strong></div>
            <div><span>Category</span><strong>{detailTx.category}</strong></div>
            <div><span>Counterparty</span><strong>{detailTx.party}</strong></div>
            <div>
              <span>Amount</span>
              <strong style={{ color: detailTx.flow === 'in' ? 'var(--ad-success)' : 'var(--ad-text)' }}>
                {detailTx.flow === 'in' ? '+' : '-'}{formatINR(detailTx.amount)}
              </strong>
            </div>
            <div><span>Status</span><AdminStatusBadge status={detailTx.status} /></div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={expenseModal}
        title="Record Marketplace Expense (Preview)"
        onClose={() => setExpenseModal(false)}
        maxWidth={480}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setExpenseModal(false)}
            >
              Cancel
            </button>
            <button type="submit" form="ad-expense-form" className="ad-btn ad-btn--primary">
              Add Entry
            </button>
          </>
        }
      >
        <form id="ad-expense-form" className="ad-form-grid" onSubmit={handleSaveExpense}>
          <div className="ad-field ad-field--full">
            <label>Payee / Description</label>
            <input
              required
              value={expenseForm.party}
              onChange={(e) => setExpenseForm((p) => ({ ...p, party: e.target.value }))}
              placeholder="e.g. Delhivery Packaging Cartons Batch"
            />
          </div>
          <div className="ad-field">
            <label>Expense Category</label>
            <select
              value={expenseForm.category}
              onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="Operational Expenses">Operational Expenses</option>
              <option value="Marketing Expense">Marketing Expense</option>
              <option value="Platform Maintenance">Platform Maintenance</option>
              <option value="Other Business Expenses">Other Business Expenses</option>
            </select>
          </div>
          <div className="ad-field">
            <label>Amount (₹)</label>
            <input
              required
              type="number"
              min="1"
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))}
              placeholder="12500"
            />
          </div>
          <div className="ad-field">
            <label>Date</label>
            <input
              type="date"
              value={expenseForm.date}
              onChange={(e) => setExpenseForm((p) => ({ ...p, date: e.target.value }))}
            />
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
