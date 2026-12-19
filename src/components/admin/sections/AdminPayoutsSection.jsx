import React, { useMemo, useState } from 'react';
import { Eye, CheckCircle2, Wallet, Clock, CheckCheck, IndianRupee } from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminStatCard,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

export function AdminPayoutsSection({
  payouts = [],
  onSimulatePayout,
}) {
  const [tab, setTab] = useState('all'); // 'all' | 'Requested' | 'Pending' | 'Paid'
  const [search, setSearch] = useState('');
  const [detailPayout, setDetailPayout] = useState(null);
  const [processTarget, setProcessTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payouts.filter((p) => {
      if (tab !== 'all' && p.paymentStatus !== tab) return false;
      if (!q) return true;
      return (
        p.vendorName.toLowerCase().includes(q) ||
        String(p.transactionId || '').toLowerCase().includes(q)
      );
    });
  }, [payouts, tab, search]);

  const totals = useMemo(() => {
    return payouts.reduce(
      (acc, p) => {
        acc.totalSales += p.totalSales;
        acc.commission += p.commissionDeduction;
        acc.alreadyPaid += p.alreadyPaid;
        acc.pending += p.pendingPayment;
        return acc;
      },
      { totalSales: 0, commission: 0, alreadyPaid: 0, pending: 0 }
    );
  }, [payouts]);

  const openProcessModal = (payout) => {
    setProcessTarget(payout);
    setPayAmount(String(payout.pendingPayment || 0));
    setPayRef(`UTR-BN-${Math.floor(1000000 + Math.random() * 8999999)}`);
  };

  const handleConfirmSimulatedPayment = (e) => {
    e.preventDefault();
    const numeric = Number(payAmount);
    if (!numeric || numeric <= 0) return;
    onSimulatePayout?.(
      processTarget.id,
      Math.min(numeric, processTarget.pendingPayment),
      payRef.trim() || `UTR-BN-${Date.now()}`
    );
    setProcessTarget(null);
  };

  return (
    <div>
      <div className="ad-kpi-grid">
        <AdminStatCard
          icon={IndianRupee}
          label="Gross Vendor Sales"
          value={formatINR(totals.totalSales)}
          tone="forest"
        />
        <AdminStatCard
          icon={Wallet}
          label="Platform Commission"
          value={formatINR(totals.commission)}
          tone="pista"
        />
        <AdminStatCard
          icon={CheckCheck}
          label="Amount Already Paid"
          value={formatINR(totals.alreadyPaid)}
        />
        <AdminStatCard
          icon={Clock}
          label="Pending Settlements"
          value={formatINR(totals.pending)}
        />
      </div>

      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Vendor Payouts</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Search vendor name or transaction ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AdminSelectMenu
            label="Filter payout status"
            icon={Wallet}
            defaultVal="all"
            value={tab}
            options={[
              { value: 'all', label: `All Payouts (${payouts.length})` },
              {
                value: 'Requested',
                label: `Payout Requests (${payouts.filter((p) => p.paymentStatus === 'Requested').length})`,
              },
              {
                value: 'Pending',
                label: `Pending Settlements (${payouts.filter((p) => p.paymentStatus === 'Pending').length})`,
              },
              {
                value: 'Paid',
                label: `Completed Payments (${payouts.filter((p) => p.paymentStatus === 'Paid').length})`,
              },
            ]}
            onChange={setTab}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Vendor Name</th>
                <th>Book-Wise Sales</th>
                <th>Total Sales</th>
                <th>Commission</th>
                <th>Net Payable</th>
                <th>Already Paid</th>
                <th>Pending Payment</th>
                <th>Transaction ID</th>
                <th>Payment Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No payout statements match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setDetailPayout(p);
                    }}
                  >
                    <td><strong>{p.vendorName}</strong></td>
                    <td>{(p.bookWiseSales || []).length} books tracked</td>
                    <td>{formatINR(p.totalSales)}</td>
                    <td>
                      -{formatINR(p.commissionDeduction)}{' '}
                      <small style={{ color: 'var(--ad-text-muted)' }}>({p.commissionRate}%)</small>
                    </td>
                    <td><strong>{formatINR(p.netPayable)}</strong></td>
                    <td>{formatINR(p.alreadyPaid)}</td>
                    <td>
                      <strong style={{ color: p.pendingPayment > 0 ? 'var(--ad-warning)' : 'var(--ad-success)' }}>
                        {formatINR(p.pendingPayment)}
                      </strong>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.transactionId}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.paymentDate}</td>
                    <td><AdminStatusBadge status={p.paymentStatus} /></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => setDetailPayout(p)}
                        >
                          <Eye size={13} />
                          <span>Details</span>
                        </button>
                        {p.pendingPayment > 0 && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--primary"
                            onClick={() => openProcessModal(p)}
                          >
                            <CheckCircle2 size={13} />
                            <span>Process Payment</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payout Details Modal */}
      <AdminModal
        open={Boolean(detailPayout)}
        title={detailPayout ? `Payout Statement · ${detailPayout.vendorName}` : ''}
        subtitle={
          detailPayout
            ? `Ref ${detailPayout.id} · Last TXN ${detailPayout.transactionId} · ${detailPayout.paymentDate}`
            : ''
        }
        onClose={() => setDetailPayout(null)}
        maxWidth={640}
        footer={
          detailPayout && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setDetailPayout(null)}>
                Close
              </button>
              {detailPayout.pendingPayment > 0 && (
                <button
                  type="button"
                  className="ad-btn ad-btn--primary"
                  onClick={() => {
                    const target = detailPayout;
                    setDetailPayout(null);
                    openProcessModal(target);
                  }}
                >
                  <CheckCircle2 size={14} />
                  <span>Process Payment</span>
                </button>
              )}
            </>
          )
        }
      >
        {detailPayout && (
          <div>
            <div className="ad-detail-kv">
              <div><span>Total Sales</span><strong>{formatINR(detailPayout.totalSales)}</strong></div>
              <div><span>Commission ({detailPayout.commissionRate}%)</span><strong>{formatINR(detailPayout.commissionDeduction)}</strong></div>
              <div><span>Net Payable</span><strong>{formatINR(detailPayout.netPayable)}</strong></div>
              <div><span>Already Paid</span><strong>{formatINR(detailPayout.alreadyPaid)}</strong></div>
              <div><span>Pending Balance</span><strong>{formatINR(detailPayout.pendingPayment)}</strong></div>
              <div><span>Status</span><AdminStatusBadge status={detailPayout.paymentStatus} /></div>
            </div>
            <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.88rem' }}>Book-Wise Sales Breakdown</h4>
            <div className="ad-table-wrap">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>Book Title</th>
                    <th>Units Sold</th>
                    <th>Gross Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailPayout.bookWiseSales || []).map((row) => (
                    <tr key={row.title}>
                      <td>{row.title}</td>
                      <td>{row.units}</td>
                      <td><strong>{formatINR(row.amount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Simulate Payment Settlement Modal */}
      <AdminModal
        open={Boolean(processTarget)}
        title={`Simulate Vendor Payout · ${processTarget?.vendorName || ''}`}
        subtitle="Frontend UI preview settlement only — updates local payout ledger without real bank disbursement."
        onClose={() => setProcessTarget(null)}
        maxWidth={480}
        footer={
          <>
            <button
              type="button"
              className="ad-btn ad-btn--ghost"
              onClick={() => setProcessTarget(null)}
            >
              Cancel
            </button>
            <button type="submit" form="ad-payout-form" className="ad-btn ad-btn--primary">
              Confirm Simulated Settlement
            </button>
          </>
        }
      >
        {processTarget && (
          <form id="ad-payout-form" className="ad-form-grid" onSubmit={handleConfirmSimulatedPayment}>
            <div className="ad-field ad-field--full">
              <label>Pending Balance Available</label>
              <input value={formatINR(processTarget.pendingPayment)} disabled />
            </div>
            <div className="ad-field">
              <label>Settlement Amount (₹)</label>
              <input
                type="number"
                min="1"
                max={processTarget.pendingPayment}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </div>
            <div className="ad-field">
              <label>Transaction UTR Reference</label>
              <input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
              />
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
