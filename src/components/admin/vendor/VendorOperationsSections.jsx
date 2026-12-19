import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Save,
  Eye,
  Truck,
  Wallet,
  CheckCheck,
  Boxes,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
  resolveOrderUpiId,
} from '../AdminShared';
import { VendorBookDetailModal } from './VendorBookDetailModal';
import { formatINR } from '../../../data/books';

/* ============================================================================
   5. VENDOR INVENTORY MANAGEMENT
   ============================================================================ */
export function VendorInventorySection({ books = [], onUpdateBookStock }) {
  const location = useLocation();
  const [tab, setTab] = useState(() => location.state?.tab || 'all');
  const [search, setSearch] = useState('');
  const [draftStock, setDraftStock] = useState({});
  const [draftQty, setDraftQty] = useState(0);
  const [viewBook, setViewBook] = useState(null);
  const [highlightedId, setHighlightedId] = useState(
    () => location.state?.highlightBookId || null
  );

  useEffect(() => {
    if (location.state?.tab) {
      setTab(location.state.tab);
    }
    if (location.state?.highlightBookId && books.length > 0) {
      setHighlightedId(location.state.highlightBookId);
      const match = books.find((b) => b.id === location.state.highlightBookId);
      if (match) {
        setViewBook(match);
        setDraftQty(Number(match.availableQuantity ?? 0));
      }
    }
  }, [location.state, books]);

  const available = books.filter((b) => Number(b.availableQuantity) > 12);
  const low = books.filter((b) => Number(b.availableQuantity) > 0 && Number(b.availableQuantity) <= 12);
  const out = books.filter((b) => Number(b.availableQuantity) <= 0);

  const filtered = useMemo(() => {
    const base = tab === 'available' ? available : tab === 'low' ? low : tab === 'out' ? out : books;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (b) =>
        b.bookName.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
    );
  }, [books, available, low, out, tab, search]);

  const stockFilterOptions = [
    { value: 'all', label: `All Titles (${books.length})` },
    { value: 'available', label: `Available Stock (${available.length})` },
    { value: 'low', label: `Low Stock (${low.length})` },
    { value: 'out', label: `Out of Stock (${out.length})` },
  ];

  const openBookModal = (book) => {
    setViewBook(book);
    setDraftQty(Number(draftStock[book.id] ?? book.availableQuantity ?? 0));
  };

  return (
    <div className="ad-center-wrap">
      <section
        className="ad-panel ad-panel--compact"
        style={{ maxWidth: 880, marginInline: 'auto', marginBottom: 0, paddingBottom: '0.55rem' }}
      >
        <div className="ad-panel__head">
          <h2>Inventory Management</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Search book title, author, or ISBN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AdminSelectMenu
            label="Filter inventory by stock status"
            icon={Boxes}
            defaultVal="all"
            value={tab}
            options={stockFilterOptions}
            onChange={setTab}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact ad-table--tight ad-table--no-footer">
            <thead>
              <tr>
                <th>Book</th>
                <th>ISBN</th>
                <th>Status</th>
                <th>Current Qty</th>
                <th className="ad-th-left ad-th-fit">Update Stock Quantity</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.35rem' }}>
                    No titles found in this stock filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const qty = draftStock[b.id] ?? b.availableQuantity;
                  const stockLabel =
                    qty <= 0 ? 'Out of Stock' : qty <= 12 ? 'Low Stock' : 'In Stock';
                  return (
                    <tr
                      key={b.id}
                      className={`ad-row-clickable ${b.id === highlightedId ? 'ad-row-highlight' : ''}`.trim()}
                      onClick={(e) => {
                        if (e.target.closest('input, button, a, select, textarea')) return;
                        openBookModal(b);
                      }}
                    >
                      <td>
                        <button
                          type="button"
                          className="ad-book-cell ad-book-cell--compact ad-book-link"
                          onClick={() => openBookModal(b)}
                          title={`View details for ${b.bookName}`}
                        >
                          <img src={b.coverImage} alt={b.bookName} className="ad-book-thumb" />
                          <div>
                            <strong>{b.bookName}</strong>
                            <div style={{ fontSize: '0.72rem', color: 'var(--ad-text-muted)' }}>
                              {b.author}
                            </div>
                          </div>
                        </button>
                      </td>
                      <td>{b.isbn}</td>
                      <td><AdminStatusBadge status={stockLabel} /></td>
                      <td><strong>{b.availableQuantity} units</strong></td>
                      <td className="ad-td-left ad-td-fit">
                        <div className="ad-actions-cell">
                          <input
                            type="number"
                            min="0"
                            className="ad-input"
                            style={{ width: 88, height: 32 }}
                            value={qty}
                            onChange={(e) =>
                              setDraftStock((p) => ({ ...p, [b.id]: Number(e.target.value) }))
                            }
                          />
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--primary"
                            onClick={() => onUpdateBookStock?.(b.id, Math.max(0, Number(qty || 0)))}
                          >
                            <Save size={13} />
                            <span>Update</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <VendorBookDetailModal
        book={viewBook}
        showDescription={false}
        onClose={() => setViewBook(null)}
        footer={
          viewBook && (
            <>
              <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setViewBook(null)}>
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => {
                  const nextQty = Math.max(0, Number(draftQty || 0));
                  onUpdateBookStock?.(viewBook.id, nextQty);
                  setDraftStock((p) => ({ ...p, [viewBook.id]: nextQty }));
                  setViewBook((prev) =>
                    prev
                      ? {
                          ...prev,
                          availableQuantity: nextQty,
                          stockStatus:
                            nextQty <= 0 ? 'Out of Stock' : nextQty <= 12 ? 'Low Stock' : 'In Stock',
                        }
                      : null
                  );
                }}
              >
                <Save size={14} />
                <span>Update Stock</span>
              </button>
            </>
          )
        }
      >
        {viewBook && (
          <div className="ad-field" style={{ marginTop: '0.65rem' }}>
            <label>Update Stock Quantity (Units)</label>
            <input
              type="number"
              min="0"
              value={draftQty}
              onChange={(e) => setDraftQty(Number(e.target.value))}
            />
          </div>
        )}
      </VendorBookDetailModal>
    </div>
  );
}

/* ============================================================================
   6. VENDOR ORDER MANAGEMENT (Scoped strictly to Vendor's own orders)
   ============================================================================ */
export function findMatchedVendorBook(order, books = []) {
  return books.find(
    (b) =>
      (order?.bookId && b.id === order.bookId) ||
      String(b.bookName || b.title || '').toLowerCase() ===
        String(order?.book || '').toLowerCase()
  );
}

export function resolveVendorOrderAmount(order, books = []) {
  const qty = Math.max(1, Number(order?.quantity || 1));
  const matchedBook = findMatchedVendorBook(order, books);

  if (matchedBook && matchedBook.vendorPrice !== undefined && matchedBook.vendorPrice !== null) {
    return Number(matchedBook.vendorPrice) * qty;
  }
  if (order?.vendorAmount !== undefined && order?.vendorAmount !== null) {
    return Number(order.vendorAmount);
  }
  if (order?.vendorUnitPrice !== undefined && order?.vendorUnitPrice !== null) {
    return Number(order.vendorUnitPrice) * qty;
  }
  if (matchedBook && matchedBook.sellingPrice !== undefined && matchedBook.sellingPrice !== null) {
    return Number(matchedBook.sellingPrice) * qty;
  }
  return Number(order?.orderAmount || 0);
}

export function VendorOrdersSection({ orders = [], books = [], onUpdateOrder }) {
  const location = useLocation();
  const [statusTab, setStatusTab] = useState(() => location.state?.statusTab || 'All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    if (location.state?.statusTab) {
      setStatusTab(location.state.statusTab);
      setPage(1);
    }
    if (location.state?.selectedOrderId && orders.length > 0) {
      const match = orders.find((o) => o.orderId === location.state.selectedOrderId);
      if (match) {
        setSelectedOrder({ ...match });
      }
    }
  }, [location.state, orders]);

  const statusOptions = [
    'All',
    'Pending',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
  ].map((t) => {
    const count =
      t === 'All' ? orders.length : orders.filter((o) => o.orderStatus === t).length;
    return {
      value: t,
      label: `${t === 'All' ? 'All Orders' : t} (${count})`,
    };
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusTab !== 'All' && o.orderStatus !== statusTab) return false;
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.book.toLowerCase().includes(q)
      );
    });
  }, [orders, statusTab, search]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selectedOrderUpiId = resolveOrderUpiId(selectedOrder);

  return (
    <div className="ad-center-wrap">
      <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
        <div className="ad-panel__head">
          <h2>Order Management</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Search Order ID, customer, or book title..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter orders by status"
            icon={CheckCheck}
            defaultVal="All"
            value={statusTab}
            options={statusOptions}
            onChange={(val) => {
              setStatusTab(val);
              setPage(1);
            }}
          />
        </div>

        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact ad-table--books ad-table--tight">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Book &amp; Qty</th>
                <th>Amount</th>
                <th className="ad-th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '1.35rem' }}>
                    No orders match your search.
                  </td>
                </tr>
              ) : (
                paged.map((o) => {
                  const vendorAmount = resolveVendorOrderAmount(o, books);
                  return (
                    <tr key={o.orderId}>
                      <td><strong>{o.orderId}</strong></td>
                      <td>
                        <div>{o.customer}</div>
                        <small style={{ color: 'var(--ad-text-muted)' }}>{o.customerPhone}</small>
                      </td>
                      <td>{o.book} × {o.quantity}</td>
                      <td><strong>{formatINR(vendorAmount)}</strong></td>
                      <td className="ad-td-actions">
                        <div className="ad-actions-cell ad-actions-cell--center">
                          <button
                            type="button"
                            className="ad-btn ad-btn--sm ad-btn--pista"
                            onClick={() => setSelectedOrder({ ...o })}
                          >
                            <Eye size={13} />
                            <span>Details &amp; Status</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Order ${selectedOrder.orderId}` : ''}
        subtitle={selectedOrder ? `Ordered ${selectedOrder.orderDate}` : ''}
        onClose={() => setSelectedOrder(null)}
        footer={
          <>
            <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setSelectedOrder(null)}>
              Close
            </button>
            <button
              type="button"
              className="ad-btn ad-btn--primary"
              onClick={() => {
                onUpdateOrder?.(selectedOrder);
                setSelectedOrder(null);
              }}
            >
              <Truck size={14} />
              <span>Update Order Status</span>
            </button>
          </>
        }
      >
        {selectedOrder && (
          <div>
            <div className="ad-detail-kv">
              <div><span>Customer Name</span><strong>{selectedOrder.customer}</strong></div>
              <div><span>Phone &amp; Email</span><strong>{selectedOrder.customerPhone} · {selectedOrder.customerEmail}</strong></div>
              <div><span>Shipping Address</span><strong>{selectedOrder.shippingAddress}</strong></div>
              <div><span>Book &amp; Qty</span><strong>{selectedOrder.book} (Qty {selectedOrder.quantity})</strong></div>
              <div><span>Total Amount (Vendor Price)</span><strong>{formatINR(resolveVendorOrderAmount(selectedOrder, books))}</strong></div>
              <div><span>Order Date</span><strong>{selectedOrder.orderDate}</strong></div>
              <div>
                <span>Payment</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.1rem' }}>
                  <AdminStatusBadge status={selectedOrder.paymentStatus} />
                  <small style={{ color: 'var(--ad-text-muted)' }}>{selectedOrder.paymentMethod}</small>
                </div>
                {selectedOrderUpiId && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--ad-text-secondary)', marginTop: '0.25rem' }}>
                    UPI ID: <strong>{selectedOrderUpiId}</strong>
                  </div>
                )}
              </div>
              <div>
                <span>Order Status</span>
                <AdminStatusBadge status={selectedOrder.orderStatus} />
              </div>
            </div>
            <div className="ad-field">
              <label>Update Order Status</label>
              <select
                value={selectedOrder.orderStatus}
                onChange={(e) => {
                  const st = e.target.value;
                  setSelectedOrder((p) => ({
                    ...p,
                    orderStatus: st,
                    shippingStatus: st === 'Delivered' ? 'Delivered' : st === 'Shipped' ? 'In Transit' : st,
                  }));
                }}
              >
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="Shipped">Shipped</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}

/* ============================================================================
   8. VENDOR PAYMENTS
   ============================================================================ */
export function VendorPaymentsSection({ vendor, payout, payoutHistory = [], refunds = [] }) {
  const navigate = useNavigate();
  const [txDetail, setTxDetail] = useState(null);
  const [refundDetail, setRefundDetail] = useState(null);

  const bankLabel = vendor?.bankAccountNo
    ? `${vendor.bankName || 'Bank Account'} · ${vendor.bankAccountNo}`
    : vendor?.bankName || 'Primary Bank Account';

  const makeTxRow = (txId, date, amount, status, bankName) => ({
    txId,
    date,
    amount,
    status,
    bankAccount: bankLabel,
    bankName: bankName || vendor?.bankName || 'HDFC Bank',
    accountHolder: vendor?.bankAccountName || vendor?.ownerName || '—',
    accountNo: vendor?.bankAccountNo || '—',
    ifsc: vendor?.ifsc || '—',
  });

  const history =
    payoutHistory.length > 0
      ? payoutHistory.map((item) =>
          makeTxRow(
            item.transactionId || item.payoutId,
            item.payoutDate || '—',
            Number(item.amount || 0),
            item.payoutStatus || 'Pending',
            item.paymentMethod
          )
        )
      : [
          ...(payout?.alreadyPaid > 0
            ? [
                makeTxRow(
                  payout?.transactionId || 'UTR-HDFC-8840192',
                  payout?.paymentDate || '2026-12-10',
                  payout.alreadyPaid,
                  'Paid',
                  vendor?.bankName
                ),
              ]
            : []),
          ...(payout?.pendingPayment > 0
            ? [
                makeTxRow(
                  'NEXT-BATCH-DEC',
                  'Scheduled',
                  payout.pendingPayment,
                  payout.paymentStatus || 'Pending',
                  vendor?.bankName
                ),
              ]
            : []),
        ];

  return (
    <div className="ad-sales-center">
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Payment History &amp; Payout Status</h2>
        </div>
        <div className="ad-table-wrap">
          <table className="ad-table ad-table--compact ad-table--tight">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Bank Account</th>
                <th>Amount</th>
                <th className="ad-th-actions">Details</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '1.35rem' }}>
                    No payout transactions recorded yet.
                  </td>
                </tr>
              ) : (
                history.map((h) => (
                  <tr key={h.txId}>
                    <td><strong>{h.txId}</strong></td>
                    <td>{h.bankAccount}</td>
                    <td><strong>{formatINR(h.amount)}</strong></td>
                    <td className="ad-td-actions">
                      <div className="ad-actions-cell ad-actions-cell--center">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => setTxDetail(h)}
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
      </section>

      <section className="ad-panel ad-panel--compact" style={{ marginBottom: 0 }}>
        <div className="ad-panel__head">
          <h2>Refund Information</h2>
        </div>
        {refunds.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--ad-text-muted)', fontSize: '0.83rem' }}>
            No refund deductions recorded for your store.
          </p>
        ) : (
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact ad-table--tight">
              <thead>
                <tr>
                  <th>Refund ID</th>
                  <th>Order ID</th>
                  <th>Book</th>
                  <th className="ad-th-actions">Details</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((r) => (
                  <tr
                    key={r.refundId}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setRefundDetail(r);
                    }}
                  >
                    <td><strong>{r.refundId}</strong></td>
                    <td>{r.orderId}</td>
                    <td>{r.book}</td>
                    <td className="ad-td-actions">
                      <div className="ad-actions-cell ad-actions-cell--center">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--ghost"
                          onClick={() => setRefundDetail(r)}
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminModal
        open={Boolean(refundDetail)}
        title={refundDetail ? `Refund · ${refundDetail.refundId}` : ''}
        subtitle={refundDetail ? `Order ${refundDetail.orderId}` : ''}
        onClose={() => setRefundDetail(null)}
        maxWidth={540}
        footer={
          refundDetail && (
            <>
              <button
                type="button"
                className="ad-btn ad-btn--ghost"
                onClick={() => setRefundDetail(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="ad-btn ad-btn--primary"
                onClick={() => {
                  const targetOrderId = refundDetail.orderId;
                  setRefundDetail(null);
                  navigate('/vendor/orders', { state: { selectedOrderId: targetOrderId } });
                }}
              >
                <Eye size={14} />
                <span>View Order</span>
              </button>
            </>
          )
        }
      >
        {refundDetail && (
          <div className="ad-detail-kv" style={{ marginBottom: 0 }}>
            <div><span>Refund ID</span><strong>{refundDetail.refundId}</strong></div>
            <div><span>Order ID</span><strong>{refundDetail.orderId}</strong></div>
            <div><span>Book</span><strong>{refundDetail.book}</strong></div>
            <div><span>Customer</span><strong>{refundDetail.customer || '—'}</strong></div>
            <div><span>Refund Amount</span><strong>{formatINR(refundDetail.refundAmount)}</strong></div>
            <div><span>Request Date</span><strong>{refundDetail.requestDate || '—'}</strong></div>
            <div><span>Status</span><AdminStatusBadge status={refundDetail.refundStatus} /></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <span>Refund Reason</span>
              <strong>{refundDetail.refundReason}</strong>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(txDetail)}
        title={`Transaction · ${txDetail?.txId || ''}`}
        onClose={() => setTxDetail(null)}
        maxWidth={780}
        footer={
          <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setTxDetail(null)}>
            Close
          </button>
        }
      >
        {txDetail && (
          <div className="ad-table-wrap">
            <table className="ad-table ad-table--compact">
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Date</th>
                  <th>Bank Account</th>
                  <th>Account No. &amp; IFSC</th>
                  <th>Amount</th>
                  <th>Payout Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>{txDetail.txId}</strong></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{txDetail.date}</td>
                  <td>
                    <div><strong>{txDetail.bankName}</strong></div>
                    <small style={{ color: 'var(--ad-text-muted)' }}>{txDetail.accountHolder}</small>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <div>{txDetail.accountNo}</div>
                    <small style={{ color: 'var(--ad-text-muted)' }}>IFSC: {txDetail.ifsc}</small>
                  </td>
                  <td><strong>{formatINR(txDetail.amount)}</strong></td>
                  <td><AdminStatusBadge status={txDetail.status} /></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
