import React, { useMemo, useState } from 'react';
import {
  Eye,
  ArrowUpDown,
  Truck,
  Calendar,
  Store,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import {
  AdminStatusBadge,
  AdminModal,
  AdminPagination,
  AdminSelectMenu,
  resolveOrderUpiId,
} from '../AdminShared';
import { formatINR } from '../../../data/books';

const ORDER_STATUSES = [
  'Order Placed',
  'Payment Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const SHIPPING_STATUSES = [
  'Awaiting Confirmation',
  'Binding & QC',
  'Ready for Pickup',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Cancelled Before Dispatch',
];

export function AdminOrdersSection({
  orders = [],
  onUpdateOrder,
}) {
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | '7d' | '30d'
  const [sortBy, setSortBy] = useState('orderDate');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const vendorOptions = useMemo(
    () => ['All', ...Array.from(new Set(orders.map((o) => o.vendor)))],
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const refNow = new Date('2026-12-11T23:59:59');

    return orders
      .filter((o) => {
        if (vendorFilter !== 'All' && o.vendor !== vendorFilter) return false;
        if (paymentFilter !== 'All' && o.paymentStatus !== paymentFilter) return false;
        if (statusFilter !== 'All' && o.orderStatus !== statusFilter) return false;

        if (dateFilter !== 'all') {
          const d = new Date(o.orderDate);
          const diffDays = (refNow - d) / (1000 * 60 * 60 * 24);
          if (dateFilter === 'today' && diffDays > 1.2) return false;
          if (dateFilter === '7d' && diffDays > 7) return false;
          if (dateFilter === '30d' && diffDays > 30) return false;
        }

        if (!q) return true;
        return (
          o.orderId.toLowerCase().includes(q) ||
          o.customer.toLowerCase().includes(q) ||
          o.vendor.toLowerCase().includes(q) ||
          o.book.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const valA = sortBy === 'orderAmount' ? a.orderAmount : a.orderDate;
        const valB = sortBy === 'orderAmount' ? b.orderAmount : b.orderDate;
        if (valA === valB) return 0;
        const cmp = valA > valB ? 1 : -1;
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [orders, search, vendorFilter, paymentFilter, statusFilter, dateFilter, sortBy, sortDir]);

  const pageSize = 7;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selectedOrderUpiId = resolveOrderUpiId(selectedOrder);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  return (
    <div>
      <section className="ad-panel ad-panel--compact">
        <div className="ad-panel__head">
          <h2>Order Management</h2>
        </div>

        <div className="ad-toolbar ad-toolbar--compact">
          <input
            type="search"
            className="ad-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Search Order ID, customer, vendor, or book title..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter by date"
            icon={Calendar}
            defaultVal="all"
            value={dateFilter}
            options={[
              { value: 'all', label: 'All Dates' },
              { value: 'today', label: 'Today' },
              { value: '7d', label: 'Last 7 Days' },
              { value: '30d', label: 'Last 30 Days' },
            ]}
            onChange={(val) => {
              setDateFilter(val);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter by vendor"
            icon={Store}
            defaultVal="All"
            value={vendorFilter}
            options={vendorOptions.map((v) => ({
              value: v,
              label: v === 'All' ? 'All Vendors' : v,
            }))}
            onChange={(val) => {
              setVendorFilter(val);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter by payment status"
            icon={CreditCard}
            defaultVal="All"
            value={paymentFilter}
            options={[
              { value: 'All', label: 'All Payments' },
              { value: 'Paid', label: 'Paid' },
              { value: 'Pending', label: 'Pending' },
              { value: 'Refunded', label: 'Refunded' },
            ]}
            onChange={(val) => {
              setPaymentFilter(val);
              setPage(1);
            }}
          />

          <AdminSelectMenu
            label="Filter by order status"
            icon={CheckCircle2}
            defaultVal="All"
            value={statusFilter}
            options={[
              { value: 'All', label: 'All Order Statuses' },
              ...ORDER_STATUSES.map((st) => ({ value: st, label: st })),
            ]}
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
                <th>Order ID</th>
                <th>Customer</th>
                <th>Vendor</th>
                <th>Book</th>
                <th>Qty</th>
                <th>
                  <button
                    type="button"
                    className="ad-sort-btn"
                    onClick={() => toggleSort('orderAmount')}
                  >
                    <span>Order Amount</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th>Payment Status</th>
                <th>Order Status</th>
                <th>Shipping Status</th>
                <th>
                  <button
                    type="button"
                    className="ad-sort-btn"
                    onClick={() => toggleSort('orderDate')}
                  >
                    <span>Order Date</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    No matching orders found. Adjust filters or search query.
                  </td>
                </tr>
              ) : (
                paged.map((order) => (
                  <tr
                    key={order.orderId}
                    className="ad-row-clickable"
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      setSelectedOrder({ ...order });
                    }}
                  >
                    <td><strong>{order.orderId}</strong></td>
                    <td>{order.customer}</td>
                    <td>{order.vendor}</td>
                    <td>
                      <div className="ad-book-cell ad-book-cell--compact">
                        <img
                          src={order.bookCover}
                          alt={order.book}
                          className="ad-book-thumb"
                        />
                        <span>{order.book}</span>
                      </div>
                    </td>
                    <td>{order.quantity}</td>
                    <td><strong>{formatINR(order.orderAmount)}</strong></td>
                    <td><AdminStatusBadge status={order.paymentStatus} /></td>
                    <td><AdminStatusBadge status={order.orderStatus} /></td>
                    <td><AdminStatusBadge status={order.shippingStatus} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{order.orderDate}</td>
                    <td>
                      <div className="ad-actions-cell">
                        <button
                          type="button"
                          className="ad-btn ad-btn--sm ad-btn--pista"
                          onClick={() => setSelectedOrder({ ...order })}
                        >
                          <Eye size={13} />
                          <span>Details</span>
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
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </section>

      <AdminModal
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Order Details · ${selectedOrder.orderId}` : ''}
        subtitle={
          selectedOrder
            ? `Placed on ${selectedOrder.orderDate} · Assigned to ${selectedOrder.vendor}`
            : ''
        }
        onClose={() => setSelectedOrder(null)}
        footer={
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
                onUpdateOrder?.(selectedOrder);
                setSelectedOrder(null);
              }}
            >
              <Truck size={15} />
              <span>Save Fulfillment Update</span>
            </button>
          </>
        }
      >
        {selectedOrder && (
          <div>
            <div className="ad-detail-kv">
              <div>
                <span>Customer Name</span>
                <strong>{selectedOrder.customer}</strong>
              </div>
              <div>
                <span>Contact</span>
                <strong>
                  {selectedOrder.customerPhone} · {selectedOrder.customerEmail}
                </strong>
              </div>
              <div>
                <span>Delivery Address</span>
                <strong>{selectedOrder.shippingAddress}</strong>
              </div>
              <div>
                <span>Payment Method &amp; Amount</span>
                <strong>
                  {selectedOrder.paymentMethod} · {formatINR(selectedOrder.orderAmount)}
                </strong>
                {selectedOrderUpiId && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--ad-text-secondary)', marginTop: '0.25rem' }}>
                    UPI ID: <strong>{selectedOrderUpiId}</strong>
                  </div>
                )}
              </div>
              <div>
                <span>Book Title &amp; Quantity</span>
                <strong>
                  {selectedOrder.book} (Qty {selectedOrder.quantity})
                </strong>
              </div>
              <div>
                <span>AWB / Tracking ID</span>
                <strong>{selectedOrder.trackingId || 'Not assigned yet'}</strong>
              </div>
            </div>

            <div className="ad-form-grid">
              <div className="ad-field">
                <label>Order Status (Preview Update)</label>
                <select
                  value={selectedOrder.orderStatus}
                  onChange={(e) =>
                    setSelectedOrder((p) => ({ ...p, orderStatus: e.target.value }))
                  }
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ad-field">
                <label>Shipping Status</label>
                <select
                  value={selectedOrder.shippingStatus}
                  onChange={(e) =>
                    setSelectedOrder((p) => ({ ...p, shippingStatus: e.target.value }))
                  }
                >
                  {SHIPPING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
