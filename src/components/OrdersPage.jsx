import React, { useEffect, useState } from 'react';
import {
  Check,
  Truck,
  MapPin,
  Package,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { formatINR } from '../data/books';
import '../styles/CheckoutPages.css';

const TRACKING_STEPS = [
  { key: 'order_placed', label: 'Order Placed' },
  { key: 'payment_confirmed', label: 'Payment Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_INDEX_MAP = TRACKING_STEPS.reduce((acc, s, idx) => {
  acc[s.key] = idx;
  return acc;
}, {});

function formatEventTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

/**
 * Physical Book Orders Page with Live 8-Stage Delivery Status Timeline,
 * Courier Tracking Details, Order Cancellation (before shipment), and Digital Reader launch.
 */
export function OrdersPage({
  orders = [],
  recentOrderId = null,
  initialTrackedOrderId = null,
  onExplore,
  onCancelOrder,
  onRequestRefund,
}) {
  const [expandedOrderIds, setExpandedOrderIds] = useState(() =>
    initialTrackedOrderId ? { [initialTrackedOrderId]: true } : {}
  );
  const [cancellingId, setCancellingId] = useState(null);
  const [refundOpenId, setRefundOpenId] = useState(null);
  const [refundReason, setRefundReason] = useState('Changed my mind');
  const [refundingId, setRefundingId] = useState(null);

  useEffect(() => {
    if (initialTrackedOrderId) {
      setExpandedOrderIds((prev) => ({
        ...prev,
        [initialTrackedOrderId]: true,
      }));
    }
  }, [initialTrackedOrderId]);

  const latestOrder = recentOrderId
    ? orders.find((o) => (o.order_number || o.id) === recentOrderId) || null
    : null;

  const toggleTracking = (orderId) => {
    setExpandedOrderIds((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  };

  const handleCancelClick = async (orderNumber) => {
    if (!onCancelOrder || cancellingId) return;
    setCancellingId(orderNumber);
    try {
      await onCancelOrder(orderNumber);
    } finally {
      setCancellingId(null);
    }
  };

  const handleRefundSubmit = async (orderNumber) => {
    if (!onRequestRefund || refundingId) return;
    setRefundingId(orderNumber);
    try {
      await onRequestRefund(orderNumber, refundReason);
      setRefundOpenId(null);
    } finally {
      setRefundingId(null);
    }
  };

  return (
    <div className="bn-chk-page">
      <div className="bn-orders-wrap">
        <div className="bn-orders-head">
          <div>
            <h1 className="bn-orders-title">My Orders</h1>
          </div>
        </div>

        {latestOrder && latestOrder.status !== 'cancelled' && (
          <div className="bn-orders-banner" role="status">
            <div className="bn-orders-banner__lead">
              <div className="bn-orders-banner__icon" aria-hidden="true">
                <Check size={20} strokeWidth={2.4} />
              </div>
              <div>
                <h2>Order {latestOrder.order_number || latestOrder.id} Confirmed</h2>
                <p>
                  Your physical book will be delivered to your doorstep. Your complete digital edition is also unlocked in My Library.
                </p>
              </div>
            </div>
          </div>
        )}

        {orders.length === 0 ? (
          <div className="bn-order-empty">
            <h2>No Orders Placed Yet</h2>
            <p>Purchase any physical edition from BOOKNOVA to track doorstep delivery and unlock digital reading here.</p>
            <button
              type="button"
              className="bn-chk-primary-btn"
              onClick={onExplore}
            >
              Browse Books
            </button>
          </div>
        ) : (
          <div className="bn-orders-list">
            {orders.map((order) => {
              const orderId = order.order_number || order.id;
              const isExpanded = Boolean(expandedOrderIds[orderId]);
              const isCancelled = order.status === 'cancelled';
              const activeStepIdx = STATUS_INDEX_MAP[order.status] ?? 0;
              const eventsByStatus = (order.tracking_events || []).reduce((acc, ev) => {
                acc[ev.status] = ev;
                return acc;
              }, {});
              const estDate = order.estimated_delivery_date || null;

              return (
                <article key={orderId} className="bn-order-card">
                  <header className="bn-order-card__head bn-order-card__head--physical">
                    <div className="bn-order-meta">
                      <small>Order ID</small>
                      <strong>{orderId}</strong>
                    </div>

                    <div className="bn-order-meta">
                      <small>Order Date</small>
                      <strong>{order.placed_at || order.placedAt}</strong>
                    </div>

                    <div className="bn-order-meta">
                      <small>Payment</small>
                      <strong>{order.payment_method_label || order.paymentMethodLabel}</strong>
                    </div>

                    <div className="bn-order-meta">
                      <small>Total</small>
                      <strong>{formatINR(order.total_amount ?? order.total ?? 0)}</strong>
                    </div>

                    <span
                      className={`bn-order-status-pill ${
                        isCancelled ? 'is-cancelled' : ''
                      }`}
                    >
                      {order.status_label || order.status}
                    </span>
                  </header>

                  {/* Delivery Address & Estimated Delivery Strip */}
                  <div className="bn-order-delivery-strip">
                    <div className="bn-order-delivery-strip__addr">
                      <MapPin size={14} aria-hidden="true" />
                      <span>
                        <strong>Delivery Address:</strong>{' '}
                        {order.delivery_address || order.shippingAddress}
                      </span>
                    </div>
                    {estDate && !isCancelled && (
                      <div className="bn-order-delivery-strip__eta">
                        <Clock size={14} aria-hidden="true" />
                        <span>Est. Delivery: {estDate}</span>
                      </div>
                    )}
                  </div>

                  {/* Purchased Physical Books */}
                  <div className="bn-order-card__items">
                    {(order.items || []).map((item, idx) => {
                      const title = item.book_title || item.title;
                      const author = item.book_author || item.author;
                      const cover = item.cover_image || item.coverImage;
                      const unitPrice = item.unit_price ?? item.price ?? 0;
                      const qty = item.quantity ?? item.qty ?? 1;
                      const slug = item.book_slug || item.id;

                      return (
                        <div key={`${orderId}-${slug}-${idx}`} className="bn-order-item-row">
                          <div className="bn-order-item-thumb">
                            {cover ? (
                              <img
                                src={cover}
                                alt={`${title} cover`}
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="bn-sum-thumb__fallback">{title}</div>
                            )}
                          </div>

                          <div className="bn-order-item-info">
                            <strong>{title}</strong>
                            <span>
                              {author} · Qty: {qty} · {formatINR(unitPrice)} each
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Order Tracking Footer Actions */}
                  <footer className="bn-order-card__foot">
                    <button
                      type="button"
                      className="bn-order-btn-dl"
                      onClick={() => toggleTracking(orderId)}
                      aria-expanded={isExpanded}
                    >
                      <Truck size={14} />
                      <span>Track Order</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    <div className="bn-order-card__foot-right">
                      {order.payment_status === 'refunded' && (
                        <span className="bn-order-refunded-pill">Refunded</span>
                      )}

                      {order.can_refund && order.payment_status === 'verified' && (
                        <button
                          type="button"
                          className="bn-order-btn-dl"
                          onClick={() =>
                            setRefundOpenId((prev) =>
                              prev === orderId ? null : orderId
                            )
                          }
                        >
                          <RotateCcw size={14} />
                          <span>Request Refund</span>
                        </button>
                      )}

                      {order.can_cancel && !isCancelled && (
                        <button
                          type="button"
                          className="bn-order-btn-cancel"
                          disabled={cancellingId === orderId}
                          onClick={() => handleCancelClick(orderId)}
                        >
                          <XCircle size={14} />
                          <span>
                            {cancellingId === orderId ? 'Cancelling...' : 'Cancel Order'}
                          </span>
                        </button>
                      )}
                    </div>
                  </footer>

                  {refundOpenId === orderId && (
                    <div className="bn-refund-panel" role="region" aria-label={`Refund request for ${orderId}`}>
                      <div className="bn-refund-panel__row">
                        <label htmlFor={`refund-reason-${orderId}`}>Refund Reason</label>
                        <select
                          id={`refund-reason-${orderId}`}
                          value={refundReason}
                          onChange={(e) => setRefundReason(e.target.value)}
                        >
                          <option value="Changed my mind">Changed my mind</option>
                          <option value="Damaged cover or pages">Damaged cover or pages</option>
                          <option value="Ordered wrong edition">Ordered wrong edition</option>
                          <option value="Delivery delayed">Delivery delayed</option>
                        </select>
                        <button
                          type="button"
                          className="bn-detail-refund-submit"
                          disabled={refundingId === orderId}
                          onClick={() => handleRefundSubmit(orderId)}
                        >
                          {refundingId === orderId ? 'Refunding...' : 'Confirm Refund'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Expandable Order Tracking Timeline */}
                  {isExpanded && (
                    <div className="bn-track-panel" role="region" aria-label={`Tracking timeline for ${orderId}`}>
                      <div className="bn-track-panel__head">
                        <div>
                          <strong>Physical Shipment Progress</strong>
                          {(order.courier_name || order.tracking_number) && (
                            <span>
                              {[order.courier_name, order.tracking_number]
                                .filter(Boolean)
                                .join(' · Tracking #')}
                            </span>
                          )}
                        </div>
                        {estDate && !isCancelled && (
                          <span className="bn-track-eta-badge">
                            Estimated Arrival: {estDate}
                          </span>
                        )}
                      </div>

                      {isCancelled ? (
                        <div className="bn-track-cancelled-box">
                          <XCircle size={18} />
                          <div>
                            <strong>Order Cancelled</strong>
                            <p>
                              {eventsByStatus.cancelled?.description ||
                                'This order has been cancelled prior to dispatch.'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <ol className="bn-track-timeline">
                          {TRACKING_STEPS.map((step, stepIdx) => {
                            const isDone = stepIdx <= activeStepIdx;
                            const isCurrent = stepIdx === activeStepIdx;
                            const ev = eventsByStatus[step.key];

                            return (
                              <li
                                key={step.key}
                                className={`bn-track-step ${isDone ? 'is-done' : ''} ${
                                  isCurrent ? 'is-current' : ''
                                }`}
                              >
                                <span className="bn-track-step__dot" aria-hidden="true">
                                  {isDone ? (
                                    <Check size={12} strokeWidth={2.7} />
                                  ) : (
                                    <Package size={12} />
                                  )}
                                </span>
                                <div className="bn-track-step__body">
                                  <div className="bn-track-step__title-row">
                                    <strong>{step.label}</strong>
                                    {ev?.occurred_at && (
                                      <small>{formatEventTime(ev.occurred_at)}</small>
                                    )}
                                  </div>
                                  {ev?.description && <p>{ev.description}</p>}
                                  {ev?.location && (
                                    <span className="bn-track-step__loc">{ev.location}</span>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
