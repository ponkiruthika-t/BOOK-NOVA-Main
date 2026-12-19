import React, { useMemo, useState } from 'react';
import { Eye, Check, X, CheckCheck, RotateCcw } from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminConfirmDialog,
  AdminPagination,
  AdminSelectMenu,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

export function AdminRefundsSection({
  refunds = [],
  onDecideRefund,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [detailRefund, setDetailRefund] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return refunds.filter((r) => {
      if (statusFilter !== 'All' && r.refundStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.refundId.toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.customer.toLowerCase().includes(q) ||
        r.vendor.toLowerCase().includes(q) ||
        r.book.toLowerCase().includes(q)
      );
    });
  }, [refunds, search, statusFilter]);

  const pageSize = 7;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Refund Management</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Search Refund ID, Order ID, customer, vendor, or book..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter refund status"
            icon={RotateCcw}
            defaultVal="All"
            value={statusFilter}
            options={['All', 'Pending', 'Approved', 'Completed', 'Rejected'].map((st) => ({
              value: st,
              label: `${st} (${
                st === 'All'
                  ? refunds.length
                  : refunds.filter((r) => r.refundStatus === st).length
              })`,
            }))}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th>Refund ID</th>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Vendor</th>
                <th>Book</th>
                <th>Refund Reason</th>
                <th>Amount</th>
                <th>Request Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No refund claims match your filter.
                  </td>
                </tr>
              ) : (
                paged.map((r) => (
                  <tr
                    key={r.refundId}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setDetailRefund(r);
                    }}
                  >
                    <td><strong>{r.refundId}</strong></td>
                    <td>{r.orderId}</td>
                    <td>{r.customer}</td>
                    <td>{r.vendor}</td>
                    <td>{r.book}</td>
                    <td style={{ maxWidth: 220 }}>{r.refundReason}</td>
                    <td><strong>{formatINR(r.refundAmount)}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r.requestDate}</td>
                    <td><AdminStatusBadge status={r.refundStatus} /></td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => setDetailRefund(r)}
                        >
                          <Eye size={13} />
                        </button>
                        {r.refundStatus === 'Pending' && (
                          <>
                            <button
                              type="button"
                              className="ad-btn ad-btn--sm ad-btn--primary"
                              onClick={() =>
                                setConfirmTarget({
                                  refund: r,
                                  nextStatus: 'Approved',
                                  title: `Approve Refund ${r.refundId}`,
                                  message: `Approve ${formatINR(r.refundAmount)} refund for ${r.customer} on Order ${r.orderId}?`,
                                  confirmLabel: 'Approve Refund',
                                  tone: 'forest',
                                })
                              }
                            >
                              <Check size={13} />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              className="ad-btn ad-btn--sm ad-btn--danger"
                              onClick={() =>
                                setConfirmTarget({
                                  refund: r,
                                  nextStatus: 'Rejected',
                                  title: `Reject Refund ${r.refundId}`,
                                  message: `Reject refund claim ${r.refundId} from ${r.customer}?`,
                                  confirmLabel: 'Reject',
                                  tone: 'danger',
                                })
                              }
                            >
                              <X size={13} />
                            </button>
                          </>
                        )}
                        {r.refundStatus === 'Approved' && (
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--pista"
                            onClick={() =>
                              setConfirmTarget({
                                refund: r,
                                nextStatus: 'Completed',
                                title: `Mark Refund ${r.refundId} Settled`,
                                message: `Mark ${formatINR(r.refundAmount)} refund as completed in local preview?`,
                                confirmLabel: 'Mark Completed',
                                tone: 'forest',
                              })
                            }
                          >
                            <CheckCheck size={13} />
                            <span>Complete</span>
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

        <AdminPagination
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </section>

      <AdminModal
        open={Boolean(detailRefund)}
        title={detailRefund ? `Refund Claim · ${detailRefund.refundId}` : ''}
        subtitle={
          detailRefund ? `Order ${detailRefund.orderId} · ${detailRefund.customerEmail}` : ''
        }
        onClose={() => setDetailRefund(null)}
        footer={
          detailRefund && (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div className="ad-actions-cell">
                {detailRefund.refundStatus === 'Pending' && (
                  <>
                    <button
                      type="button"
                      className="ad-btn ad-btn--primary"
                      onClick={() => {
                        const r = detailRefund;
                        setDetailRefund(null);
                        setConfirmTarget({
                          refund: r,
                          nextStatus: 'Approved',
                          title: `Approve Refund ${r.refundId}`,
                          message: `Approve ${formatINR(r.refundAmount)} refund for ${r.customer} on Order ${r.orderId}?`,
                          confirmLabel: 'Approve Refund',
                          tone: 'forest',
                        });
                      }}
                    >
                      <Check size={14} />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      className="ad-btn ad-btn--danger"
                      onClick={() => {
                        const r = detailRefund;
                        setDetailRefund(null);
                        setConfirmTarget({
                          refund: r,
                          nextStatus: 'Rejected',
                          title: `Reject Refund ${r.refundId}`,
                          message: `Reject refund claim ${r.refundId} from ${r.customer}?`,
                          confirmLabel: 'Reject',
                          tone: 'danger',
                        });
                      }}
                    >
                      <X size={14} />
                      <span>Reject</span>
                    </button>
                  </>
                )}
                {detailRefund.refundStatus === 'Approved' && (
                  <button
                    type="button"
                    className="ad-btn ad-btn--pista"
                    onClick={() => {
                      const r = detailRefund;
                      setDetailRefund(null);
                      setConfirmTarget({
                        refund: r,
                        nextStatus: 'Completed',
                        title: `Mark Refund ${r.refundId} Settled`,
                        message: `Mark ${formatINR(r.refundAmount)} refund as completed in local preview?`,
                        confirmLabel: 'Mark Completed',
                        tone: 'forest',
                      });
                    }}
                  >
                    <CheckCheck size={14} />
                    <span>Mark Completed</span>
                  </button>
                )}
              </div>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setDetailRefund(null)}>
                Close
              </button>
            </div>
          )
        }
      >
        {detailRefund && (
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div><span>Customer</span><strong>{detailRefund.customer}</strong></div>
            <div><span>Vendor Store</span><strong>{detailRefund.vendor}</strong></div>
            <div><span>Book Edition</span><strong>{detailRefund.book}</strong></div>
            <div><span>Refund Amount</span><strong>{formatINR(detailRefund.refundAmount)}</strong></div>
            <div><span>Requested Date</span><strong>{detailRefund.requestDate}</strong></div>
            <div><span>Status</span><AdminStatusBadge status={detailRefund.refundStatus} /></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <span>Stated Customer Reason</span>
              <strong>{detailRefund.refundReason}</strong>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.title}
        message={confirmTarget?.message}
        confirmLabel={confirmTarget?.confirmLabel}
        tone={confirmTarget?.tone || 'forest'}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => {
          onDecideRefund?.(confirmTarget.refund.refundId, confirmTarget.nextStatus);
          setConfirmTarget(null);
        }}
      />
    </div>
  );
}
