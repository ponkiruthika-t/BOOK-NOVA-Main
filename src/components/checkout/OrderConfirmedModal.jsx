import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, BookOpen, Truck, X, ShieldCheck, Package } from 'lucide-react';
import { formatINR } from '../../data/books';
import '../../styles/CheckoutPages.css';

const POPUP_EASE = [0.22, 1, 0.36, 1];

/**
 * Physical Book Order Confirmed Popup Modal displayed ONLY after backend payment verification.
 * Highlights doorstep physical delivery details + unlocked online reading access in My Library.
 */
export function OrderConfirmedModal({
  order,
  onClose,
  onReadBook,
  onTrackOrder,
  onViewOrders,
}) {
  useEffect(() => {
    if (!order) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [order, onClose]);

  const orderIdLabel = order?.order_number || order?.id;
  const totalPaid = order?.total_amount ?? order?.total ?? 0;
  const deliveryAddress =
    order?.delivery_address || order?.shippingAddress || 'Address on file';
  const estDate = order?.estimated_delivery_date || null;

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          className="bn-order-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bn-order-confirmed-title"
        >
          <motion.div
            className="bn-order-modal"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.28, ease: POPUP_EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="bn-order-modal__close"
              onClick={onClose}
              aria-label="Close order confirmation"
            >
              <X size={16} />
            </button>

            <div className="bn-order-modal__hero">
              <motion.div
                className="bn-order-modal__seal"
                initial={{ scale: 0.65, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.06, ease: POPUP_EASE }}
              >
                <Check size={26} strokeWidth={2.5} />
              </motion.div>

              <span className="bn-order-modal__id">Order #{orderIdLabel}</span>
              <h2 id="bn-order-confirmed-title" className="bn-order-modal__title">
                Your order has been confirmed!
              </h2>
              <p className="bn-order-modal__sub">
                Your physical book will be delivered to your doorstep. Your complete digital edition is also unlocked in My Library.
              </p>
            </div>

            <div className="bn-order-modal__summary-grid">
              <div>
                <small>Total Paid</small>
                <strong>{formatINR(totalPaid)}</strong>
              </div>
              <div>
                <small>Payment Method</small>
                <strong>{order.payment_method_label || order.paymentMethodLabel}</strong>
              </div>
              <div>
                <small>Order Date</small>
                <strong>{order.placed_at || order.placedAt}</strong>
              </div>
              {estDate && (
                <div>
                  <small>Estimated Delivery</small>
                  <strong>{estDate}</strong>
                </div>
              )}
              <div className="bn-order-modal__addr-span">
                <small>Delivery Address</small>
                <strong>{deliveryAddress}</strong>
              </div>
            </div>

            <div className="bn-order-modal__items">
              {order.items?.map((item, idx) => {
                const title = item.book_title || item.title;
                const author = item.book_author || item.author;
                const cover = item.cover_image || item.coverImage;
                const unitPrice = item.unit_price ?? item.price ?? 0;
                const qty = item.quantity ?? item.qty ?? 1;
                const slug = item.book_slug || item.id;

                return (
                  <div
                    key={`${orderIdLabel}-modal-${slug}-${idx}`}
                    className="bn-order-modal__item"
                  >
                    <div className="bn-order-modal__thumb">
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

                    <div className="bn-order-modal__item-meta">
                      <strong>{title}</strong>
                      <span>
                        {author} · Qty: {qty} · {formatINR(unitPrice)}
                      </span>
                    </div>

                    <span className="bn-order-modal__item-tag">
                      <Package size={12} />
                      <span>Print + Digital</span>
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="bn-order-modal__footer">
              <span className="bn-order-modal__trust">
                <ShieldCheck size={14} />
                <span>Physical Dispatch + Digital Access</span>
              </span>

              <div className="bn-order-modal__actions">
                {order.items?.[0] && (
                  <button
                    type="button"
                    className="bn-order-btn-read"
                    onClick={() => {
                      const first = order.items[0];
                      onClose?.();
                      onReadBook?.({
                        id: first.book_slug || first.id,
                        title: first.book_title || first.title,
                      });
                    }}
                  >
                    <BookOpen size={14} />
                    <span>Start Reading</span>
                  </button>
                )}

                <button
                  type="button"
                  className="bn-order-btn-dl"
                  onClick={() => {
                    onClose?.();
                    onTrackOrder?.(orderIdLabel);
                  }}
                >
                  <Truck size={14} />
                  <span>Track Order</span>
                </button>

                <button
                  type="button"
                  className="bn-order-btn-dl"
                  onClick={() => {
                    onClose?.();
                    onViewOrders?.();
                  }}
                >
                  <span>View Orders</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
