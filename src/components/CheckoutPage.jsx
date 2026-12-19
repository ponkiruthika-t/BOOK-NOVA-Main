import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CreditCard,
  QrCode,
  HelpCircle,
  Loader2,
  Minus,
  Plus,
  Check,
  Tag,
} from 'lucide-react';
import {
  createPhysicalOrder,
  verifyOrderPayment,
} from '../services/storeApi';
import '../styles/CheckoutPages.css';

const COUNTRIES = ['India', 'United States', 'United Kingdom', 'Canada', 'Singapore'];

const STATES_BY_COUNTRY = {
  India: [
    'Karnataka',
    'Maharashtra',
    'Delhi',
    'Tamil Nadu',
    'Kerala',
    'Telangana',
    'West Bengal',
    'Gujarat',
  ],
  'United States': ['California', 'New York', 'Texas', 'Washington', 'Massachusetts'],
  'United Kingdom': ['Greater London', 'Manchester', 'Edinburgh', 'Oxfordshire'],
  Canada: ['Ontario', 'British Columbia', 'Quebec'],
  Singapore: ['Central Region'],
};

const UPI_APPS = [
  { id: 'GPay', label: 'GPay', handle: 'okaxis', mark: 'G', markBg: '#eef4ff', markColor: '#1a56db' },
  { id: 'PhonePe', label: 'PhonePe', handle: 'ybl', mark: 'Pe', markBg: '#f3eefc', markColor: '#5f259f' },
  { id: 'Paytm', label: 'Paytm', handle: 'paytm', mark: 'Pt', markBg: '#e8f7fc', markColor: '#006bb6' },
  { id: 'BHIM', label: 'BHIM', handle: 'upi', mark: 'BH', markBg: '#eef7f0', markColor: '#0f5c37' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatINRDecimal(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCardNumber(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw) {
  const digits = raw.replace(/\D/g, '').slice(0, 6);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function passesLuhnClient(digits) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Unified Physical Book Checkout, Payment & Order Review Page.
 * Collects complete delivery address, verifies payment through Django + Razorpay/Card/UPI
 * before confirming any order or unlocking digital access.
 */
export function CheckoutPage({
  items = [],
  user = null,
  initialDraft,
  promoCode = '',
  promoDiscount = 0,
  onApplyPromo,
  onUpdateItemQty,
  onBack,
  onCompleteOrder,
}) {
  const [form, setForm] = useState({
    fullName: initialDraft?.fullName || user?.name || '',
    phone: initialDraft?.phone || '',
    email: initialDraft?.email || user?.email || '',
    billingAddress: initialDraft?.billingAddress || initialDraft?.address || '',
    city: initialDraft?.city || '',
    state: initialDraft?.state || '',
    postalCode: initialDraft?.postalCode || '',
    country: initialDraft?.country || 'India',
    termsAccepted: initialDraft?.termsAccepted ?? false,
  });

  const [paymentMethod, setPaymentMethod] = useState(
    initialDraft?.preferredPayment === 'upi' ? 'upi' : 'card'
  );
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState(user?.name || '');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [upiId, setUpiId] = useState('');
  const [selectedUpiApp, setSelectedUpiApp] = useState('GPay');

  const [showTermsNote, setShowTermsNote] = useState(false);
  const [showPromoBox, setShowPromoBox] = useState(Boolean(promoCode));
  const [promoInput, setPromoInput] = useState(promoCode || '');
  const [promoFeedback, setPromoFeedback] = useState(
    promoCode ? `Code "${promoCode}" applied` : ''
  );

  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  const groupedItems = useMemo(() => {
    const map = new Map();
    items.forEach((book) => {
      const existing = map.get(book.id);
      if (existing) {
        existing.qty += 1;
      } else {
        map.set(book.id, { book, qty: 1 });
      }
    });
    return Array.from(map.values());
  }, [items]);

  const sellingSubtotal = useMemo(
    () => groupedItems.reduce((sum, entry) => sum + entry.book.price * entry.qty, 0),
    [groupedItems]
  );

  const originalSubtotal = useMemo(
    () =>
      groupedItems.reduce((sum, entry) => {
        const listPrice =
          entry.book.originalPrice && entry.book.originalPrice > entry.book.price
            ? entry.book.originalPrice
            : entry.book.price;
        return sum + listPrice * entry.qty;
      }, 0),
    [groupedItems]
  );

  const editionSavings = Math.max(0, originalSubtotal - sellingSubtotal);
  const shippingCost = sellingSubtotal >= 499 || groupedItems.length === 0 ? 0 : 49;
  const totalDiscount = editionSavings + promoDiscount;
  const totalPayable = Math.max(
    0,
    originalSubtotal + shippingCost - totalDiscount
  );
  const includedTaxes = Math.round(((totalPayable * 5) / 105) * 100) / 100;

  const stateSuggestions =
    STATES_BY_COUNTRY[form.country] || STATES_BY_COUNTRY.India;

  const clearError = (key) => {
    if (!errors[key] && !errors._banner) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      delete next._banner;
      return next;
    });
  };

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    clearError(key);
  };

  const handleAutofillSample = () => {
    const defaultName = form.fullName.trim() || user?.name || 'Pooja Sharma';
    setForm((prev) => ({
      ...prev,
      fullName: defaultName,
      phone: prev.phone.trim() || '+91 98765 43210',
      email: prev.email.trim() || user?.email || 'reader@booknova.in',
      billingAddress: prev.billingAddress.trim() || '14 Museum Road, Shanthala Nagar',
      city: prev.city.trim() || 'Bengaluru',
      state: prev.state.trim() || 'Karnataka',
      postalCode: prev.postalCode.trim() || '560001',
      country: prev.country || 'India',
      termsAccepted: true,
    }));
    if (!cardName.trim()) setCardName(defaultName);
    setErrors({});
  };

  const handleApplyPromoSubmit = (e) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) return;
    if (cleaned === 'BOOKNOVA10') {
      const d = Math.round(sellingSubtotal * 0.1);
      onApplyPromo?.('BOOKNOVA10', d);
      setPromoFeedback(`BOOKNOVA10 applied — saved ${formatINRDecimal(d)} extra`);
    } else if (cleaned === 'FIRSTREAD') {
      const d = Math.min(75, Math.round(sellingSubtotal * 0.15));
      onApplyPromo?.('FIRSTREAD', d);
      setPromoFeedback(`FIRSTREAD applied — saved ${formatINRDecimal(d)} extra`);
    } else {
      onApplyPromo?.('', 0);
      setPromoFeedback('Try code BOOKNOVA10 or FIRSTREAD.');
    }
  };

  const validateAll = () => {
    const next = {};
    if (!form.fullName.trim()) {
      next.fullName = 'Customer name is required.';
    }
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      next.phone = 'Valid phone number is required.';
    }
    if (!form.email.trim() || !EMAIL_RE.test(form.email.trim())) {
      next.email = 'Valid email address is required.';
    }
    if (!form.billingAddress.trim()) {
      next.billingAddress = 'Complete delivery address is required.';
    }
    if (!form.city.trim()) {
      next.city = 'City is required.';
    }
    if (!form.state.trim()) {
      next.state = 'State is required.';
    }
    if (!form.postalCode.trim() || form.postalCode.trim().length < 4) {
      next.postalCode = 'Valid Postal PIN code is required.';
    }
    if (!form.country.trim()) {
      next.country = 'Please select your country.';
    }
    if (!form.termsAccepted) {
      next.termsAccepted = 'Please agree to the Terms and Conditions to continue.';
    }

    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19 || !passesLuhnClient(digits)) {
        next.cardNumber = 'Enter a valid 13–19 digit card number.';
      }
      if (!cardName.trim()) {
        next.cardName = 'Name on card is required.';
      }
      if (!/^(0[1-9]|1[0-2])\/(\d{2}|\d{4})$/.test(cardExpiry.trim())) {
        next.cardExpiry = 'Use MM/YYYY or MM/YY format.';
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        next.cardCvv = '3 or 4 digit CVV required.';
      }
    } else if (paymentMethod === 'upi') {
      if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) {
        next.upiId = 'Enter a valid UPI ID (for example: name@okaxis).';
      }
    }

    if (Object.keys(next).length > 0) {
      next._banner = 'Please complete the highlighted delivery and payment details.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (processing || groupedItems.length === 0) return;

    if (!validateAll()) {
      setTimeout(() => {
        const firstInvalid = document.querySelector(
          '.bn-onechk-input.has-error, .bn-onechk-terms.has-error'
        );
        firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid?.focus?.();
      }, 20);
      return;
    }

    setProcessing(true);
    setErrors({});

    try {
      // Step 1: Create pending order on backend with authoritative prices
      const created = await createPhysicalOrder({
        customer_name: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        address_line: form.billingAddress.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        postal_code: form.postalCode.trim(),
        country: form.country.trim(),
        promo_code: promoCode || '',
        payment_method: paymentMethod,
        items: groupedItems.map(({ book, qty }) => ({
          book_slug: book.id,
          quantity: qty,
        })),
      });

      const createdOrder = created.order;
      let verifiedResult;

      // Step 2: Verify payment explicitly on backend before marking confirmed
      if (paymentMethod === 'card') {
        verifiedResult = await verifyOrderPayment({
          order_number: createdOrder.order_number,
          payment_method: 'card',
          card_number: cardNumber,
          card_name: cardName.trim(),
          card_expiry: cardExpiry.trim(),
          card_cvv: cardCvv.trim(),
        });
      } else {
        verifiedResult = await verifyOrderPayment({
          order_number: createdOrder.order_number,
          payment_method: 'upi',
          upi_id: upiId.trim(),
        });
      }

      if (!verifiedResult?.verified || !verifiedResult?.order) {
        throw new Error('Backend could not verify payment. Please try again.');
      }

      await onCompleteOrder?.(verifiedResult.order);
    } catch (err) {
      const apiMsg =
        err?.response?.data?.detail ||
        err?.message ||
        'Payment verification failed. Your order was not confirmed.';
      setErrors({ _banner: apiMsg });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setProcessing(false);
    }
  };

  if (groupedItems.length === 0) {
    return (
      <div className="bn-onechk-page">
        <div className="bn-orders-wrap">
          <div className="bn-onechk-empty-back">
            <button
              type="button"
              className="bn-chk-back-link"
              onClick={onBack}
              aria-label="Go back"
              title="Back"
            >
              <ArrowLeft size={17} strokeWidth={1.9} />
            </button>
          </div>
          <div className="bn-order-empty">
            <h2>Your Checkout Bag is Empty</h2>
            <p>Add physical books from BOOKNOVA to continue to delivery checkout.</p>
            <button type="button" className="bn-chk-primary-btn" onClick={onBack}>
              Browse Books
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeUpiApp = UPI_APPS.find((a) => a.id === selectedUpiApp) || UPI_APPS[0];

  return (
    <div className="bn-onechk-page">
      <form className="bn-onechk-split" onSubmit={handlePaySubmit} noValidate>
        {/* LEFT COLUMN: Physical Delivery Details + Payment Information */}
        <div className="bn-onechk-left">
          <button
            type="button"
            className="bn-chk-back-link bn-onechk-back"
            onClick={onBack}
            aria-label="Go back"
            title="Back"
          >
            <ArrowLeft size={17} strokeWidth={1.9} />
          </button>

          {errors._banner && (
            <p className="bn-chk-banner-err bn-onechk-banner" role="alert">
              {errors._banner}
            </p>
          )}

          {/* SECTION 1: PHYSICAL DELIVERY DETAILS */}
          <section aria-labelledby="bn-billing-heading">
            <div className="bn-onechk-section-head">
              <h1 id="bn-billing-heading" className="bn-onechk-heading">
                Delivery Details
              </h1>
              <button
                type="button"
                className="bn-chk-inline-link"
                onClick={handleAutofillSample}
              >
                Autofill sample
              </button>
            </div>

            <div className="bn-onechk-fields">
              <div className="bn-onechk-field">
                <label htmlFor="bn-bill-name">Customer Name</label>
                <input
                  id="bn-bill-name"
                  type="text"
                  className={`bn-onechk-input ${errors.fullName ? 'has-error' : ''}`}
                  value={form.fullName}
                  onChange={(e) => {
                    updateField('fullName', e.target.value);
                    if (!cardName.trim()) setCardName(e.target.value);
                  }}
                  placeholder="Full Name"
                  autoComplete="name"
                />
                {errors.fullName && (
                  <span className="bn-chk-err">{errors.fullName}</span>
                )}
              </div>

              <div className="bn-onechk-grid-2">
                <div className="bn-onechk-field">
                  <label htmlFor="bn-bill-phone">Phone Number</label>
                  <input
                    id="bn-bill-phone"
                    type="tel"
                    className={`bn-onechk-input ${errors.phone ? 'has-error' : ''}`}
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                  />
                  {errors.phone && (
                    <span className="bn-chk-err">{errors.phone}</span>
                  )}
                </div>

                <div className="bn-onechk-field">
                  <label htmlFor="bn-bill-email">Email Address</label>
                  <input
                    id="bn-bill-email"
                    type="email"
                    className={`bn-onechk-input ${errors.email ? 'has-error' : ''}`}
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="reader@booknova.in"
                    autoComplete="email"
                  />
                  {errors.email && (
                    <span className="bn-chk-err">{errors.email}</span>
                  )}
                </div>
              </div>

              <div className="bn-onechk-field">
                <label htmlFor="bn-bill-addr">Complete Delivery Address</label>
                <input
                  id="bn-bill-addr"
                  type="text"
                  className={`bn-onechk-input ${
                    errors.billingAddress ? 'has-error' : ''
                  }`}
                  value={form.billingAddress}
                  onChange={(e) => updateField('billingAddress', e.target.value)}
                  placeholder="House / Flat, Street, Landmark"
                  autoComplete="street-address"
                />
                {errors.billingAddress && (
                  <span className="bn-chk-err">{errors.billingAddress}</span>
                )}
              </div>

              <div className="bn-onechk-grid-3">
                <div className="bn-onechk-field">
                  <label htmlFor="bn-bill-city">City</label>
                  <input
                    id="bn-bill-city"
                    type="text"
                    className={`bn-onechk-input ${errors.city ? 'has-error' : ''}`}
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="City"
                    autoComplete="address-level2"
                  />
                  {errors.city && <span className="bn-chk-err">{errors.city}</span>}
                </div>

                <div className="bn-onechk-field">
                  <label htmlFor="bn-bill-state">State</label>
                  <input
                    id="bn-bill-state"
                    type="text"
                    list="bn-state-suggestions"
                    className={`bn-onechk-input ${errors.state ? 'has-error' : ''}`}
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    placeholder="State"
                    autoComplete="address-level1"
                  />
                  <datalist id="bn-state-suggestions">
                    {stateSuggestions.map((st) => (
                      <option key={st} value={st} />
                    ))}
                  </datalist>
                  {errors.state && <span className="bn-chk-err">{errors.state}</span>}
                </div>

                <div className="bn-onechk-field">
                  <label htmlFor="bn-bill-zip">Postal PIN Code</label>
                  <input
                    id="bn-bill-zip"
                    type="text"
                    className={`bn-onechk-input ${errors.postalCode ? 'has-error' : ''}`}
                    value={form.postalCode}
                    onChange={(e) => updateField('postalCode', e.target.value)}
                    placeholder="560001"
                    autoComplete="postal-code"
                  />
                  {errors.postalCode && (
                    <span className="bn-chk-err">{errors.postalCode}</span>
                  )}
                </div>
              </div>

              <div className="bn-onechk-field">
                <label htmlFor="bn-bill-country">Country</label>
                <select
                  id="bn-bill-country"
                  className={`bn-onechk-input bn-onechk-select ${
                    errors.country ? 'has-error' : ''
                  }`}
                  value={form.country}
                  onChange={(e) => updateField('country', e.target.value)}
                  autoComplete="country-name"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {errors.country && (
                  <span className="bn-chk-err">{errors.country}</span>
                )}
              </div>

              <div
                className={`bn-onechk-terms ${
                  errors.termsAccepted ? 'has-error' : ''
                }`}
              >
                <label className="bn-onechk-terms__label">
                  <input
                    type="checkbox"
                    checked={form.termsAccepted}
                    onChange={(e) => updateField('termsAccepted', e.target.checked)}
                  />
                  <span>
                    I have read and agree to the{' '}
                    <button
                      type="button"
                      className="bn-onechk-terms__link"
                      onClick={() => setShowTermsNote((prev) => !prev)}
                    >
                      Terms and Conditions
                    </button>
                    .
                  </span>
                </label>

                {errors.termsAccepted && (
                  <span className="bn-chk-err">{errors.termsAccepted}</span>
                )}

                {showTermsNote && (
                  <p className="bn-onechk-terms__note">
                    Physical printed books ship to your delivery address above. Complete
                    online digital reading unlocks in My Library once backend payment
                    verification completes.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 2: PAYMENT INFORMATION */}
          <section
            className="bn-onechk-pay-section"
            aria-labelledby="bn-payment-heading"
          >
            <h2 id="bn-payment-heading" className="bn-onechk-heading">
              Payment Information
            </h2>

            <div
              className="bn-onechk-method-grid"
              role="radiogroup"
              aria-label="Payment method"
            >
              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'card'}
                className={`bn-onechk-method-card ${
                  paymentMethod === 'card' ? 'is-selected' : ''
                }`}
                onClick={() => {
                  setPaymentMethod('card');
                  setErrors({});
                }}
              >
                <span className="bn-onechk-radio" aria-hidden="true">
                  <span className="bn-onechk-radio__dot" />
                </span>
                <CreditCard size={17} strokeWidth={1.85} />
                <span>Card</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={paymentMethod === 'upi'}
                className={`bn-onechk-method-card ${
                  paymentMethod === 'upi' ? 'is-selected' : ''
                }`}
                onClick={() => {
                  setPaymentMethod('upi');
                  setErrors({});
                }}
              >
                <span className="bn-onechk-radio" aria-hidden="true">
                  <span className="bn-onechk-radio__dot" />
                </span>
                <QrCode size={17} strokeWidth={1.85} />
                <span>UPI</span>
              </button>
            </div>

            {paymentMethod === 'card' && (
              <div className="bn-onechk-fields">
                <div className="bn-onechk-field">
                  <label htmlFor="bn-card-num">Card Number</label>
                  <input
                    id="bn-card-num"
                    type="text"
                    inputMode="numeric"
                    className={`bn-onechk-input ${
                      errors.cardNumber ? 'has-error' : ''
                    }`}
                    value={cardNumber}
                    onChange={(e) => {
                      setCardNumber(formatCardNumber(e.target.value));
                      clearError('cardNumber');
                    }}
                    placeholder="XXXX XXXX XXXX XXXX"
                    autoComplete="cc-number"
                  />
                  {errors.cardNumber && (
                    <span className="bn-chk-err">{errors.cardNumber}</span>
                  )}
                </div>

                <div className="bn-onechk-field">
                  <label htmlFor="bn-card-name">Name on Card</label>
                  <input
                    id="bn-card-name"
                    type="text"
                    className={`bn-onechk-input ${
                      errors.cardName ? 'has-error' : ''
                    }`}
                    value={cardName}
                    onChange={(e) => {
                      setCardName(e.target.value);
                      clearError('cardName');
                    }}
                    placeholder="Full Name"
                    autoComplete="cc-name"
                  />
                  {errors.cardName && (
                    <span className="bn-chk-err">{errors.cardName}</span>
                  )}
                </div>

                <div className="bn-onechk-grid-2">
                  <div className="bn-onechk-field">
                    <label htmlFor="bn-card-exp">Expiry Date</label>
                    <input
                      id="bn-card-exp"
                      type="text"
                      inputMode="numeric"
                      className={`bn-onechk-input ${
                        errors.cardExpiry ? 'has-error' : ''
                      }`}
                      value={cardExpiry}
                      onChange={(e) => {
                        setCardExpiry(formatExpiry(e.target.value));
                        clearError('cardExpiry');
                      }}
                      placeholder="MM/YYYY"
                      autoComplete="cc-exp"
                    />
                    {errors.cardExpiry && (
                      <span className="bn-chk-err">{errors.cardExpiry}</span>
                    )}
                  </div>

                  <div className="bn-onechk-field">
                    <label htmlFor="bn-card-cvv">CVV</label>
                    <div className="bn-onechk-input-wrap">
                      <input
                        id="bn-card-cvv"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        className={`bn-onechk-input bn-onechk-input--with-icon ${
                          errors.cardCvv ? 'has-error' : ''
                        }`}
                        value={cardCvv}
                        onChange={(e) => {
                          setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4));
                          clearError('cardCvv');
                        }}
                        placeholder="Code"
                        autoComplete="cc-csc"
                      />
                      <span
                        className="bn-onechk-cvv-help"
                        title="3-digit security code on the back of your card"
                        aria-hidden="true"
                      >
                        <HelpCircle size={15} />
                      </span>
                    </div>
                    {errors.cardCvv && (
                      <span className="bn-chk-err">{errors.cardCvv}</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'upi' && (
              <div className="bn-onechk-fields">
                <div className="bn-onechk-field">
                  <label>Select UPI App</label>
                  <div
                    className="bn-upi-app-grid"
                    role="radiogroup"
                    aria-label="Choose UPI app"
                  >
                    {UPI_APPS.map((app) => {
                      const isSelected = selectedUpiApp === app.id;
                      return (
                        <button
                          key={app.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          className={`bn-upi-app-card ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => setSelectedUpiApp(app.id)}
                        >
                          <span
                            className="bn-upi-app-card__badge"
                            style={{
                              backgroundColor: app.markBg,
                              color: app.markColor,
                            }}
                            aria-hidden="true"
                          >
                            {app.mark}
                          </span>
                          <span className="bn-upi-app-card__meta">
                            <strong>{app.label}</strong>
                            <small>@{app.handle}</small>
                          </span>
                          <span className="bn-upi-app-card__check" aria-hidden="true">
                            {isSelected && <Check size={11} strokeWidth={2.8} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bn-onechk-field">
                  <label htmlFor="bn-upi-id">UPI ID / VPA</label>
                  <div className="bn-onechk-input-wrap">
                    <input
                      id="bn-upi-id"
                      type="text"
                      className={`bn-onechk-input ${errors.upiId ? 'has-error' : ''}`}
                      value={upiId}
                      onChange={(e) => {
                        setUpiId(e.target.value);
                        clearError('upiId');
                      }}
                      placeholder={`yourname@${activeUpiApp.handle}`}
                    />
                  </div>
                  {errors.upiId && (
                    <span className="bn-chk-err">{errors.upiId}</span>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: ORDER SUMMARY (Review Items, Qty, Totals, Verified PAY button) */}
        <aside className="bn-onechk-right" aria-label="Order summary">
          <div className="bn-onechk-summary">
            <h2 className="bn-onechk-heading">Order Summary</h2>

            <div className="bn-onechk-items">
              {groupedItems.map(({ book, qty }) => {
                const lineSelling = book.price * qty;
                const unitList =
                  book.originalPrice && book.originalPrice > book.price
                    ? book.originalPrice
                    : null;
                const lineOriginal = unitList ? unitList * qty : null;

                return (
                  <div key={book.id} className="bn-onechk-item">
                    <div className="bn-onechk-thumb">
                      {book.coverImage ? (
                        <img
                          src={book.coverImage}
                          alt={`${book.title} cover`}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div
                          className="bn-sum-thumb__fallback"
                          style={{
                            background: `linear-gradient(155deg, ${
                              book.palette?.bgTop || '#173226'
                            }, ${book.palette?.bgBottom || '#234636'})`,
                          }}
                        >
                          {book.title}
                        </div>
                      )}
                    </div>

                    <div className="bn-onechk-item__info">
                      <strong>{book.title}</strong>
                      <span>
                        {book.author} · Printed Edition ({formatINRDecimal(book.price)} each)
                      </span>

                      <div className="bn-onechk-qty" aria-label={`Quantity for ${book.title}`}>
                        <button
                          type="button"
                          onClick={() => onUpdateItemQty?.(book, -1)}
                          aria-label={`Decrease quantity of ${book.title}`}
                        >
                          <Minus size={12} strokeWidth={2.2} />
                        </button>
                        <span>{qty}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateItemQty?.(book, 1)}
                          aria-label={`Increase quantity of ${book.title}`}
                        >
                          <Plus size={12} strokeWidth={2.2} />
                        </button>
                      </div>
                    </div>

                    <div className="bn-onechk-item__price">
                      <strong>{formatINRDecimal(lineSelling)}</strong>
                      {lineOriginal && (
                        <span className="bn-onechk-item__mrp">
                          {formatINRDecimal(lineOriginal)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bn-onechk-divider" />

            <div className="bn-onechk-promo-wrap">
              {!showPromoBox ? (
                <button
                  type="button"
                  className="bn-onechk-promo-toggle"
                  onClick={() => setShowPromoBox(true)}
                >
                  <Tag size={13} />
                  <span>Have a promo code?</span>
                </button>
              ) : (
                <div className="bn-onechk-promo-bar">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="BOOKNOVA10 or FIRSTREAD"
                    aria-label="Promo code"
                  />
                  <button type="button" onClick={handleApplyPromoSubmit}>
                    Apply
                  </button>
                </div>
              )}

              {promoFeedback && (
                <p className="bn-onechk-promo-msg">
                  {promoDiscount > 0 && <Check size={12} />}
                  <span>{promoFeedback}</span>
                </p>
              )}
            </div>

            <div className="bn-onechk-totals">
              <div className="bn-onechk-row">
                <span>Subtotal</span>
                <span>{formatINRDecimal(originalSubtotal)}</span>
              </div>

              <div className="bn-onechk-row">
                <span>Shipping</span>
                <span>
                  {shippingCost === 0 ? 'Free' : formatINRDecimal(shippingCost)}
                </span>
              </div>

              {totalDiscount > 0 && (
                <div className="bn-onechk-row is-discount">
                  <span>Discount</span>
                  <span>-{formatINRDecimal(totalDiscount)}</span>
                </div>
              )}
            </div>

            <div className="bn-onechk-divider" />

            <div className="bn-onechk-grand">
              <div>
                <strong>Total</strong>
                <small>Including {formatINRDecimal(includedTaxes)} in taxes</small>
              </div>
              <strong className="bn-onechk-grand__amount">
                {formatINRDecimal(totalPayable)}
              </strong>
            </div>

            <button
              type="submit"
              className="bn-onechk-pay-btn"
              disabled={processing}
            >
              {processing ? (
                <>
                  <Loader2 size={17} className="bn-chk-spinner" />
                  <span>Verifying Payment...</span>
                </>
              ) : (
                <span>PAY {formatINRDecimal(totalPayable)}</span>
              )}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
