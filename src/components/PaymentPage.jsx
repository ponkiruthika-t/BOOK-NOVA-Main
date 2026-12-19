import React, { useMemo, useState } from 'react';
import { ArrowLeft, Lock, Loader2, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo/BrandLogo';
import { OrderSummaryPanel } from './checkout/OrderSummaryPanel';
import { formatINR } from '../data/books';
import '../styles/CheckoutPages.css';

function formatCardDigits(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryDigits(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

/**
 * Dedicated Payment Page (Card, UPI / Google Pay, Net Banking, COD)
 * matching reference card layout + secure Forest Green completion CTA.
 */
export function PaymentPage({
  items = [],
  allBooks = [],
  checkoutDraft,
  promoCode = '',
  promoDiscount = 0,
  onApplyPromo,
  onAddSuggestion,
  onBackToCheckout,
  onBackToStore,
  onCompleteOrder,
}) {
  const [method, setMethod] = useState(checkoutDraft?.preferredPayment || 'card');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardHolder, setCardHolder] = useState(
    `${checkoutDraft?.firstName || ''} ${checkoutDraft?.lastName || ''}`.trim()
  );
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [sameBilling, setSameBilling] = useState(true);
  const [billingAddress, setBillingAddress] = useState('');
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price, 0),
    [items]
  );
  const shippingCost = checkoutDraft?.shippingCost ?? 0;
  const totalPayable = Math.max(0, subtotal - promoDiscount + shippingCost);

  const addressSummary = [
    checkoutDraft?.address,
    checkoutDraft?.city,
    checkoutDraft?.state,
    checkoutDraft?.postalCode,
    checkoutDraft?.country,
  ]
    .filter(Boolean)
    .join(', ');

  const validatePayment = () => {
    const nextErrors = {};

    if (method === 'card') {
      const cleanCard = cardNumber.replace(/\s+/g, '');
      if (cleanCard.length < 13 || cleanCard.length > 16) {
        nextErrors.cardNumber = 'Enter a valid 13–16 digit card number.';
      }
      const cleanExp = expiry.replace(/\D/g, '');
      if (cleanExp.length !== 4) {
        nextErrors.expiry = 'Enter expiry as MM / YY.';
      } else {
        const month = parseInt(cleanExp.slice(0, 2), 10);
        if (month < 1 || month > 12) {
          nextErrors.expiry = 'Month must be 01–12.';
        }
      }
      if (cvv.replace(/\D/g, '').length < 3) {
        nextErrors.cvv = 'Enter 3 or 4 digit security code.';
      }
      if (!cardHolder.trim()) {
        nextErrors.cardHolder = 'Cardholder name is required.';
      }
    }

    if (method === 'upi') {
      if (!upiId.trim() || !upiId.includes('@')) {
        nextErrors.upiId = 'Enter a valid UPI ID (e.g. reader@okicici).';
      }
    }

    if (!sameBilling && !billingAddress.trim()) {
      nextErrors.billingAddress = 'Billing address is required.';
    }

    return nextErrors;
  };

  const handlePaySubmit = (e) => {
    e.preventDefault();
    if (processing || items.length === 0) return;

    const nextErrors = validatePayment();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setProcessing(true);

    let paymentLabel = 'Cash on Delivery';
    if (method === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      paymentLabel = `Card •••• ${digits.slice(-4) || '4242'}`;
    } else if (method === 'upi') {
      paymentLabel = `UPI (${upiId.trim()})`;
    } else if (method === 'netbanking') {
      paymentLabel = `Net Banking (${bankName})`;
    }

    window.setTimeout(() => {
      onCompleteOrder?.({
        items,
        subtotal,
        promoCode,
        promoDiscount,
        shippingCost,
        total: totalPayable,
        paymentMethodLabel: paymentLabel,
        shippingAddress: addressSummary || 'Digital Delivery',
        contactEmail: checkoutDraft?.email || '',
        shippingLabel:
          checkoutDraft?.shippingLabel || 'Standard Edition Courier + Instant eBook',
      });
      setProcessing(false);
    }, 600);
  };

  return (
    <div className="bn-chk-page">
      <header className="bn-chk-topbar">
        <button
          type="button"
          className="bn-chk-back-link"
          onClick={onBackToCheckout}
          aria-label="Back to Checkout"
          title="Back"
        >
          <ArrowLeft size={17} strokeWidth={1.9} />
        </button>

        <div className="bn-chk-brand">
          <BrandLogo
            size="md"
            onClick={(e) => {
              e.preventDefault();
              onBackToStore?.();
            }}
          />
        </div>

        <nav className="bn-chk-steps" aria-label="Checkout progress">
          <button
            type="button"
            className="bn-chk-step is-done is-clickable"
            onClick={onBackToCheckout}
          >
            1. Checkout
          </button>
          <span>›</span>
          <span className="bn-chk-step is-active">2. Payment</span>
          <span>›</span>
          <span className="bn-chk-step">3. Orders</span>
        </nav>
      </header>

      <div className="bn-chk-split">
        {/* Left Payment Form Column */}
        <div className="bn-chk-left">
          {/* Contact & Address Summary Box */}
          <div className="bn-chk-review-box">
            <div className="bn-chk-review-row">
              <span className="bn-chk-review-label">Contact</span>
              <span className="bn-chk-review-val">{checkoutDraft?.email}</span>
              <button
                type="button"
                className="bn-chk-inline-link"
                onClick={onBackToCheckout}
              >
                Change
              </button>
            </div>
            <div className="bn-chk-review-row">
              <span className="bn-chk-review-label">Ship to</span>
              <span className="bn-chk-review-val">{addressSummary}</span>
              <button
                type="button"
                className="bn-chk-inline-link"
                onClick={onBackToCheckout}
              >
                Change
              </button>
            </div>
            <div className="bn-chk-review-row">
              <span className="bn-chk-review-label">Method</span>
              <span className="bn-chk-review-val">
                {checkoutDraft?.shippingLabel} ·{' '}
                {shippingCost === 0 ? 'Free' : formatINR(shippingCost)}
              </span>
              <button
                type="button"
                className="bn-chk-inline-link"
                onClick={onBackToCheckout}
              >
                Change
              </button>
            </div>
          </div>

          <form onSubmit={handlePaySubmit} noValidate>
            <div className="bn-chk-section">
              <div className="bn-chk-section__head">
                <h1 className="bn-chk-section__title">Payment</h1>
              </div>
              <p className="bn-chk-section__sub">
                All transactions are encrypted and processed cleanly in INR.
              </p>

              <div className="bn-pay-box">
                {/* 1. Credit / Debit Card */}
                <label
                  className={`bn-pay-option__head ${method === 'card' ? 'is-selected' : ''}`}
                >
                  <span className="bn-pay-option__left">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={method === 'card'}
                      onChange={() => {
                        setMethod('card');
                        setErrors({});
                      }}
                    />
                    <span>Credit / Debit card</span>
                  </span>
                  <span className="bn-pay-badges" aria-hidden="true">
                    <span className="bn-pay-badge">VISA</span>
                    <span className="bn-pay-badge">MC</span>
                    <span className="bn-pay-badge">RuPay</span>
                  </span>
                </label>

                {method === 'card' && (
                  <div className="bn-pay-option__body">
                    <div className="bn-chk-field">
                      <div
                        className={`bn-chk-field-box has-icon ${
                          errors.cardNumber ? 'has-error' : ''
                        }`}
                      >
                        <label htmlFor="pay-card-num">Card number</label>
                        <input
                          id="pay-card-num"
                          type="text"
                          inputMode="numeric"
                          value={cardNumber}
                          onChange={(e) => {
                            setCardNumber(formatCardDigits(e.target.value));
                            setErrors((prev) => ({ ...prev, cardNumber: '' }));
                          }}
                          placeholder="1234 5678 9012 3456"
                        />
                        <Lock size={14} className="bn-chk-field-icon" aria-hidden="true" />
                      </div>
                      {errors.cardNumber && (
                        <span className="bn-chk-err">{errors.cardNumber}</span>
                      )}
                    </div>

                    <div className="bn-chk-row-2">
                      <div className="bn-chk-field">
                        <div className={`bn-chk-field-box ${errors.expiry ? 'has-error' : ''}`}>
                          <label htmlFor="pay-exp">Expiration date (MM / YY)</label>
                          <input
                            id="pay-exp"
                            type="text"
                            inputMode="numeric"
                            value={expiry}
                            onChange={(e) => {
                              setExpiry(formatExpiryDigits(e.target.value));
                              setErrors((prev) => ({ ...prev, expiry: '' }));
                            }}
                            placeholder="08 / 29"
                          />
                        </div>
                        {errors.expiry && <span className="bn-chk-err">{errors.expiry}</span>}
                      </div>

                      <div className="bn-chk-field">
                        <div className={`bn-chk-field-box ${errors.cvv ? 'has-error' : ''}`}>
                          <label htmlFor="pay-cvv">Security code</label>
                          <input
                            id="pay-cvv"
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={cvv}
                            onChange={(e) => {
                              setCvv(e.target.value.replace(/\D/g, '').slice(0, 4));
                              setErrors((prev) => ({ ...prev, cvv: '' }));
                            }}
                            placeholder="CVV"
                          />
                        </div>
                        {errors.cvv && <span className="bn-chk-err">{errors.cvv}</span>}
                      </div>
                    </div>

                    <div className="bn-chk-field">
                      <div
                        className={`bn-chk-field-box ${errors.cardHolder ? 'has-error' : ''}`}
                      >
                        <label htmlFor="pay-holder">Name on card</label>
                        <input
                          id="pay-holder"
                          type="text"
                          value={cardHolder}
                          onChange={(e) => {
                            setCardHolder(e.target.value);
                            setErrors((prev) => ({ ...prev, cardHolder: '' }));
                          }}
                          placeholder="Full name printed on card"
                        />
                      </div>
                      {errors.cardHolder && (
                        <span className="bn-chk-err">{errors.cardHolder}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* 2. UPI / Google Pay / PhonePe */}
                <label
                  className={`bn-pay-option__head ${method === 'upi' ? 'is-selected' : ''}`}
                >
                  <span className="bn-pay-option__left">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={method === 'upi'}
                      onChange={() => {
                        setMethod('upi');
                        setErrors({});
                      }}
                    />
                    <span>UPI / Google Pay / PhonePe</span>
                  </span>
                  <span className="bn-pay-badges" aria-hidden="true">
                    <span className="bn-pay-badge">GPay</span>
                    <span className="bn-pay-badge">UPI</span>
                  </span>
                </label>

                {method === 'upi' && (
                  <div className="bn-pay-option__body">
                    <div className="bn-chk-field">
                      <div className={`bn-chk-field-box ${errors.upiId ? 'has-error' : ''}`}>
                        <label htmlFor="pay-upi-id">UPI ID / VPA</label>
                        <input
                          id="pay-upi-id"
                          type="text"
                          value={upiId}
                          onChange={(e) => {
                            setUpiId(e.target.value);
                            setErrors((prev) => ({ ...prev, upiId: '' }));
                          }}
                          placeholder="reader@okicici"
                        />
                      </div>
                      {errors.upiId && <span className="bn-chk-err">{errors.upiId}</span>}
                    </div>
                  </div>
                )}

                {/* 3. Net Banking */}
                <label
                  className={`bn-pay-option__head ${
                    method === 'netbanking' ? 'is-selected' : ''
                  }`}
                >
                  <span className="bn-pay-option__left">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={method === 'netbanking'}
                      onChange={() => {
                        setMethod('netbanking');
                        setErrors({});
                      }}
                    />
                    <span>Net Banking</span>
                  </span>
                  <span className="bn-pay-badges" aria-hidden="true">
                    <span className="bn-pay-badge">INR</span>
                  </span>
                </label>

                {method === 'netbanking' && (
                  <div className="bn-pay-option__body">
                    <div className="bn-chk-field-box">
                      <label htmlFor="pay-bank">Select Bank</label>
                      <select
                        id="pay-bank"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                      >
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="State Bank of India">State Bank of India</option>
                        <option value="Axis Bank">Axis Bank</option>
                        <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* 4. Cash on Delivery */}
                <label
                  className={`bn-pay-option__head ${method === 'cod' ? 'is-selected' : ''}`}
                >
                  <span className="bn-pay-option__left">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={method === 'cod'}
                      onChange={() => {
                        setMethod('cod');
                        setErrors({});
                      }}
                    />
                    <span>Cash on Delivery (Print Hardcover)</span>
                  </span>
                </label>
              </div>
            </div>

            {/* Billing Address */}
            <div className="bn-chk-section">
              <div className="bn-chk-section__head">
                <h2 className="bn-chk-section__title">Billing address</h2>
              </div>

              <label className="bn-chk-check">
                <input
                  type="checkbox"
                  checked={sameBilling}
                  onChange={(e) => setSameBilling(e.target.checked)}
                />
                <span>Same as shipping address</span>
              </label>

              {!sameBilling && (
                <div className="bn-chk-field" style={{ marginTop: '0.65rem' }}>
                  <div
                    className={`bn-chk-field-box ${errors.billingAddress ? 'has-error' : ''}`}
                  >
                    <label htmlFor="pay-bill-addr">Billing Address</label>
                    <input
                      id="pay-bill-addr"
                      type="text"
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      placeholder="Full billing street address & PIN code"
                    />
                  </div>
                  {errors.billingAddress && (
                    <span className="bn-chk-err">{errors.billingAddress}</span>
                  )}
                </div>
              )}
            </div>

            <div className="bn-chk-actions">
              <button
                type="button"
                className="bn-chk-back-link"
                onClick={onBackToCheckout}
                aria-label="Back to Checkout"
                title="Back"
              >
                <ArrowLeft size={17} strokeWidth={1.9} />
              </button>

              <button
                type="submit"
                className="bn-chk-primary-btn"
                disabled={processing}
              >
                {processing ? (
                  <>
                    <Loader2 size={16} className="bn-chk-spinner" />
                    <span>Completing Order...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    <span>Pay {formatINR(totalPayable)}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Sticky Summary Column */}
        <aside className="bn-chk-right" aria-label="Order summary">
          <OrderSummaryPanel
            items={items}
            allBooks={allBooks}
            shippingCost={shippingCost}
            promoCode={promoCode}
            promoDiscount={promoDiscount}
            onApplyPromo={onApplyPromo}
            onAddSuggestion={onAddSuggestion}
          />
        </aside>
      </div>
    </div>
  );
}
