import React, { useState } from 'react';
import { AdminFinanceSection } from '../sections/AdminFinanceSection';
import { AdminPayoutsSection } from '../sections/AdminPayoutsSection';
import { AdminRefundsSection } from '../sections/AdminRefundsSection';

/**
 * Super Admin Payments & Finance Console
 * Consolidates Platform Revenue/Commission/Expenses, Vendor Payouts, and Refund Management
 * cleanly under one uncluttered sidebar entry.
 */
export function SuperAdminFinanceSuiteSection({
  transactions = [],
  payouts = [],
  refunds = [],
  onAddExpense,
  onSimulatePayout,
  onDecideRefund,
}) {
  const [subTab, setSubTab] = useState('revenue'); // 'revenue' | 'payouts' | 'refunds'

  return (
    <div className="ad-center-wrap">
      <div className="ad-tabs" style={{ justifyContent: 'center', marginBottom: '1.1rem' }}>
        <button
          type="button"
          className={`ad-tab ${subTab === 'revenue' ? 'is-active' : ''}`}
          onClick={() => setSubTab('revenue')}
        >
          Revenue, Commission &amp; Transactions
        </button>
        <button
          type="button"
          className={`ad-tab ${subTab === 'payouts' ? 'is-active' : ''}`}
          onClick={() => setSubTab('payouts')}
        >
          Vendor Payouts ({payouts.filter((p) => p.pendingPayment > 0).length} pending)
        </button>
        <button
          type="button"
          className={`ad-tab ${subTab === 'refunds' ? 'is-active' : ''}`}
          onClick={() => setSubTab('refunds')}
        >
          Refund Management ({refunds.filter((r) => r.refundStatus === 'Pending').length} pending)
        </button>
      </div>

      {subTab === 'revenue' && (
        <AdminFinanceSection
          transactions={transactions}
          onAddExpense={onAddExpense}
        />
      )}

      {subTab === 'payouts' && (
        <AdminPayoutsSection
          payouts={payouts}
          onSimulatePayout={onSimulatePayout}
        />
      )}

      {subTab === 'refunds' && (
        <AdminRefundsSection
          refunds={refunds}
          onDecideRefund={onDecideRefund}
        />
      )}
    </div>
  );
}
