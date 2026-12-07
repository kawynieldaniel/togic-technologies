import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Lock,
  Minus,
  Phone,
  Plus,
  Send,
} from 'lucide-react';
import { COMPANY_INFO, CONTACT_LINES, SERVICES } from '../data/togicData';
import { createOrderWithHistory } from '../lib/firebase';
import { PhoneLink } from './PhoneLink';
import {
  ORDER_CONSTRAINTS,
  type OrderUrgency,
  type PaymentProvider,
} from '../types/orders';

interface QuoteAndContactProps {
  preselectedService: string;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

interface FormErrors {
  customerName?: string;
  customerPhone?: string;
  serviceOrProduct?: string;
  deliveryAddress?: string;
  quantity?: string;
  instructions?: string;
  submit?: string;
}

interface ConfirmedOrderReceipt {
  orderId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  serviceOrProduct: string;
  quantity: number;
  urgency: OrderUrgency;
  instructions: string;
  paymentProvider: PaymentProvider;
  paymentStatus: 'unpaid';
  status: 'pending';
  submittedAt: string;
}

const URGENCY_OPTIONS: OrderUrgency[] = [
  'Standard Schedule',
  'Same-Day Urgent',
  'Product Delivery',
];

const PAYMENT_OPTIONS: {
  id: PaymentProvider;
  label: string;
  note: string;
}[] = [
  {
    id: 'none',
    label: 'Pay on Delivery / Site Survey',
    note: 'Standard invoice after inspection or delivery',
  },
  {
    id: 'mtn_momo',
    label: 'MTN MoMo (Preparation)',
    note: 'Marked Unpaid until provider verification is enabled',
  },
  {
    id: 'airtel_money',
    label: 'Airtel Money (Preparation)',
    note: 'Marked Unpaid until provider verification is enabled',
  },
  {
    id: 'card',
    label: 'Card / Bank Transfer (Preparation)',
    note: 'Marked Unpaid until gateway keys are configured',
  },
];

export const QuoteAndContact: React.FC<QuoteAndContactProps> = ({
  preselectedService,
  onNavigateSection,
  onOpenAdmin,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [serviceOrProduct, setServiceOrProduct] = useState(
    preselectedService || SERVICES[0].title
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [urgency, setUrgency] = useState<OrderUrgency>('Standard Schedule');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentProvider, setPaymentProvider] =
    useState<PaymentProvider>('none');

  const [step, setStep] = useState<'edit' | 'review' | 'confirmed'>('edit');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmed, setConfirmed] = useState<ConfirmedOrderReceipt | null>(
    null
  );
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    if (preselectedService) {
      setServiceOrProduct(preselectedService);
      if (step === 'confirmed') {
        setStep('edit');
        setConfirmed(null);
      }
    }
  }, [preselectedService]);

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    const nameTrimmed = customerName.trim();
    if (
      nameTrimmed.length < ORDER_CONSTRAINTS.customerName.minLength ||
      nameTrimmed.length > ORDER_CONSTRAINTS.customerName.maxLength
    ) {
      nextErrors.customerName =
        'Enter your full name or company (2 to 120 characters).';
    }

    const phoneTrimmed = customerPhone.trim();
    const compactPhone = phoneTrimmed.replace(/[\s\-()]/g, '');
    if (
      !ORDER_CONSTRAINTS.customerPhone.pattern.test(phoneTrimmed) ||
      !/^\+?\d{9,15}$/.test(compactPhone)
    ) {
      nextErrors.customerPhone =
        'Enter a valid phone number (e.g. +256 704 430 743).';
    }

    if (!serviceOrProduct.trim()) {
      nextErrors.serviceOrProduct = 'Please select a service or product.';
    }

    const addressTrimmed = deliveryAddress.trim();
    if (
      addressTrimmed.length < ORDER_CONSTRAINTS.deliveryAddress.minLength ||
      addressTrimmed.length > ORDER_CONSTRAINTS.deliveryAddress.maxLength
    ) {
      nextErrors.deliveryAddress =
        'Enter your delivery address or installation site location.';
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < ORDER_CONSTRAINTS.quantity.min ||
      quantity > ORDER_CONSTRAINTS.quantity.max
    ) {
      nextErrors.quantity = 'Quantity must be between 1 and 500.';
    }

    if (instructions.trim().length > ORDER_CONSTRAINTS.instructions.maxLength) {
      nextErrors.instructions =
        'Additional instructions cannot exceed 1000 characters.';
    }

    return nextErrors;
  };

  const handleProceedToReview = (event: React.FormEvent) => {
    event.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    setStep('review');
  };

  const handleConfirmAndSubmit = async () => {
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setStep('edit');
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const prepareResponse = await fetch('/api/orders/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryAddress: deliveryAddress.trim(),
          serviceOrProduct: serviceOrProduct.trim(),
          quantity,
          urgency,
          instructions: instructions.trim(),
          paymentProvider,
        }),
      });

      const prepareJson = await prepareResponse.json();
      if (!prepareResponse.ok) {
        if (prepareJson.fieldErrors) {
          setErrors(prepareJson.fieldErrors);
          setStep('edit');
          return;
        }
        throw new Error(prepareJson.error || 'Order validation failed.');
      }

      const { orderId, issuedAt, notifyToken, sanitizedOrder } = prepareJson;

      await createOrderWithHistory(sanitizedOrder);

      // Fire background phone push notification without blocking order confirmation if offline/unsubscribed
      fetch('/api/orders/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          issuedAt,
          notifyToken,
          customerName: sanitizedOrder.customerName,
          serviceOrProduct: sanitizedOrder.serviceOrProduct,
          deliveryAddress: sanitizedOrder.deliveryAddress,
          quantity: sanitizedOrder.quantity,
        }),
      }).catch(() => {
        // Notification dispatch failure should not fail persisted order
      });

      setConfirmed({
        orderId,
        customerName: sanitizedOrder.customerName,
        customerPhone: sanitizedOrder.customerPhone,
        deliveryAddress: sanitizedOrder.deliveryAddress,
        serviceOrProduct: sanitizedOrder.serviceOrProduct,
        quantity: sanitizedOrder.quantity,
        urgency: sanitizedOrder.urgency,
        instructions: sanitizedOrder.instructions,
        paymentProvider: sanitizedOrder.paymentProvider,
        paymentStatus: 'unpaid',
        status: 'pending',
        submittedAt: new Date().toLocaleString(),
      });
      setStep('confirmed');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to submit order right now. Please try again or call our dispatch line.';
      setErrors({ submit: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyPhone = async (id: string, formatted: string) => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedPhoneId(id);
      setTimeout(() => setCopiedPhoneId(null), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const handleCopySummary = async () => {
    if (!confirmed) return;
    const text = [
      `TOGIC TECHNOLOGIES Order Receipt (${confirmed.orderId})`,
      `Date: ${confirmed.submittedAt}`,
      `Customer: ${confirmed.customerName}`,
      `Phone: ${confirmed.customerPhone}`,
      `Service / Product: ${confirmed.serviceOrProduct} (Qty ${confirmed.quantity})`,
      `Priority: ${confirmed.urgency}`,
      `Delivery / Site Address: ${confirmed.deliveryAddress}`,
      `Order Status: Pending`,
      `Payment Status: Unpaid`,
      confirmed.instructions ? `Instructions: ${confirmed.instructions}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const resetForm = () => {
    setConfirmed(null);
    setStep('edit');
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setInstructions('');
    setQuantity(1);
    setPaymentProvider('none');
    setErrors({});
  };

  const selectedPaymentOption =
    PAYMENT_OPTIONS.find((p) => p.id === paymentProvider) || PAYMENT_OPTIONS[0];

  return (
    <>
      {/* Order & Direct Contact Section */}
      <section
        id="quote"
        className="py-14 sm:py-16 lg:py-20 bg-slate-50 text-slate-900 border-b border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left: Customer Order & Delivery Request System */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-blue-700 tracking-wide">
                  04. Order Services &amp; Deliveries
                </p>
                <span className="text-xs font-medium text-slate-500">
                  {step === 'edit' && 'Step 1 of 2 · Order Details'}
                  {step === 'review' && 'Step 2 of 2 · Review & Confirm'}
                  {step === 'confirmed' && 'Order Recorded'}
                </span>
              </div>

              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {step === 'review'
                  ? 'Review Your Order Before Submitting'
                  : 'Place Service Order or Delivery Request'}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                {step === 'review'
                  ? 'Check your contact, address, service, and quantity details below before confirming.'
                  : 'Orders are validated and saved directly to our dispatch database with instant administrator notification.'}
              </p>

              {errors.submit && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-sm text-red-800"
                >
                  <AlertCircle
                    className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errors.submit}</span>
                </div>
              )}

              {step === 'confirmed' && confirmed ? (
                <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-emerald-800 tabular-nums">
                        Confirmed · Order ID {confirmed.orderId}
                      </p>
                      <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-slate-900">
                        Order Saved &amp; Dispatch Notified
                      </h3>
                      <p className="mt-1 text-sm text-slate-700">
                        Thank you, {confirmed.customerName}. Save your Order ID (
                        <span className="font-mono font-semibold">
                          {confirmed.orderId}
                        </span>
                        ) for reference. Our team has received your request.
                      </p>
                    </div>
                  </div>

                  <dl className="mt-5 pt-4 border-t border-emerald-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Order ID</dt>
                      <dd className="font-mono font-bold text-slate-900 tabular-nums">
                        {confirmed.orderId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Date &amp; Time</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        {confirmed.submittedAt}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">
                        Service / Product &amp; Quantity
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {confirmed.serviceOrProduct} (Qty {confirmed.quantity})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Priority</dt>
                      <dd className="font-semibold text-slate-900">
                        {confirmed.urgency}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Phone</dt>
                      <dd className="font-mono text-slate-900 tabular-nums">
                        {confirmed.customerPhone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">
                        Delivery / Site Address
                      </dt>
                      <dd className="font-medium text-slate-900">
                        {confirmed.deliveryAddress}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Order Status</dt>
                      <dd className="font-semibold text-amber-800">
                        Pending Review
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Payment Status</dt>
                      <dd className="font-semibold text-slate-900">
                        Unpaid ({selectedPaymentOption.label})
                      </dd>
                    </div>
                  </dl>

                  {confirmed.instructions && (
                    <div className="mt-3 pt-3 border-t border-emerald-200/70 text-sm">
                      <p className="text-xs text-slate-500">Instructions</p>
                      <p className="mt-0.5 text-slate-800">
                        {confirmed.instructions}
                      </p>
                    </div>
                  )}

                  <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3">
                    <PhoneLink
                      phone={CONTACT_LINES[0].raw}
                      aria-label={`Call ${CONTACT_LINES[0].formatted}`}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                    >
                      <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Call {CONTACT_LINES[0].formatted}</span>
                    </PhoneLink>

                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer"
                    >
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{copiedSummary ? 'Receipt Copied' : 'Copy Receipt'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={resetForm}
                      className="inline-flex items-center justify-center min-h-[48px] px-4 py-3 rounded-lg text-slate-700 hover:text-slate-900 hover:bg-emerald-100/70 text-sm font-medium transition-colors cursor-pointer"
                    >
                      Place Another Order
                    </button>
                  </div>
                </div>
              ) : step === 'review' ? (
                <div className="mt-6 space-y-5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Full Name</dt>
                        <dd className="mt-0.5 font-semibold text-slate-900">
                          {customerName.trim()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Phone Number</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                          {customerPhone.trim()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          Service / Product
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-900">
                          {serviceOrProduct}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Quantity</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                          {quantity}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Priority</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {urgency}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          Delivery Location / Address
                        </dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {deliveryAddress.trim()}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">
                          Payment Selection
                        </dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {selectedPaymentOption.label}{' '}
                          <span className="text-xs text-slate-500">
                            (Status starts as Unpaid)
                          </span>
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">
                          Additional Instructions
                        </dt>
                        <dd className="mt-0.5 text-slate-800">
                          {instructions.trim() || 'None provided'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setStep('edit')}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Edit Order</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConfirmAndSubmit}
                      className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isSubmitting
                          ? 'Submitting & Notifying...'
                          : 'Confirm & Place Order'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleProceedToReview}
                  noValidate
                  className="mt-6 space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="min-w-0">
                      <label
                        htmlFor="quote-name"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Full Name or Company
                      </label>
                      <input
                        id="quote-name"
                        type="text"
                        autoComplete="name"
                        maxLength={ORDER_CONSTRAINTS.customerName.maxLength}
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          if (errors.customerName)
                            setErrors((p) => ({
                              ...p,
                              customerName: undefined,
                            }));
                        }}
                        placeholder="e.g. Seeth Remigio"
                        aria-invalid={Boolean(errors.customerName)}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                          errors.customerName
                            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/20'
                            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
                        }`}
                      />
                      {errors.customerName && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                          <AlertCircle
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{errors.customerName}</span>
                        </p>
                      )}
                    </div>

                    <div className="min-w-0">
                      <label
                        htmlFor="quote-phone"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Phone Number
                      </label>
                      <input
                        id="quote-phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={ORDER_CONSTRAINTS.customerPhone.maxLength}
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          if (errors.customerPhone)
                            setErrors((p) => ({
                              ...p,
                              customerPhone: undefined,
                            }));
                        }}
                        placeholder="e.g. +256 704 430 743"
                        aria-invalid={Boolean(errors.customerPhone)}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                          errors.customerPhone
                            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/20'
                            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
                        }`}
                      />
                      {errors.customerPhone && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                          <AlertCircle
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{errors.customerPhone}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-8 min-w-0">
                      <label
                        htmlFor="quote-service"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Service or Product
                      </label>
                      <select
                        id="quote-service"
                        value={serviceOrProduct}
                        onChange={(e) => setServiceOrProduct(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                      >
                        {SERVICES.map((item) => (
                          <option key={item.id} value={item.title}>
                            {item.number}. {item.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4 min-w-0">
                      <label
                        htmlFor="quote-quantity"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Quantity
                      </label>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity((q) => Math.max(1, q - 1))
                          }
                          aria-label="Decrease quantity"
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-l-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          id="quote-quantity"
                          type="number"
                          min={ORDER_CONSTRAINTS.quantity.min}
                          max={ORDER_CONSTRAINTS.quantity.max}
                          value={quantity}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setQuantity(Number.isNaN(val) ? 1 : val);
                            if (errors.quantity)
                              setErrors((p) => ({ ...p, quantity: undefined }));
                          }}
                          className="w-full min-h-[44px] px-2 py-2 border-y border-slate-300 bg-white text-center font-mono tabular-nums text-base sm:text-sm text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity((q) => Math.min(500, q + 1))
                          }
                          aria-label="Increase quantity"
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-r-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      {errors.quantity && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                          <AlertCircle
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{errors.quantity}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="quote-location"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Delivery Location or Site Address
                    </label>
                    <input
                      id="quote-location"
                      type="text"
                      maxLength={ORDER_CONSTRAINTS.deliveryAddress.maxLength}
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        if (errors.deliveryAddress)
                          setErrors((p) => ({
                            ...p,
                            deliveryAddress: undefined,
                          }));
                      }}
                      placeholder="e.g. Kampala, Ntinda / Entebbe Road"
                      aria-invalid={Boolean(errors.deliveryAddress)}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        errors.deliveryAddress
                          ? 'border-red-500 focus:border-red-600 focus:ring-red-500/20'
                          : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
                      }`}
                    />
                    {errors.deliveryAddress && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                        <AlertCircle
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{errors.deliveryAddress}</span>
                      </p>
                    )}
                  </div>

                  {/* Urgency Segmented Control */}
                  <div>
                    <span className="block text-sm font-medium text-slate-800 mb-2">
                      Order Priority
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {URGENCY_OPTIONS.map((option) => {
                        const active = urgency === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setUrgency(option)}
                            aria-pressed={active}
                            className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payment Option (Preparation Mode) */}
                  <div>
                    <label
                      htmlFor="quote-payment"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Payment Preference
                    </label>
                    <select
                      id="quote-payment"
                      value={paymentProvider}
                      onChange={(e) =>
                        setPaymentProvider(e.target.value as PaymentProvider)
                      }
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                    >
                      {PAYMENT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-slate-500">
                      {selectedPaymentOption.note}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="quote-details"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Additional Instructions (Optional)
                    </label>
                    <textarea
                      id="quote-details"
                      rows={3}
                      maxLength={ORDER_CONSTRAINTS.instructions.maxLength}
                      value={instructions}
                      onChange={(e) => {
                        setInstructions(e.target.value);
                        if (errors.instructions)
                          setErrors((p) => ({
                            ...p,
                            instructions: undefined,
                          }));
                      }}
                      placeholder="Specify device model, perimeter length, battery capacity, preferred delivery time, or landmarks..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <span>Review Order</span>
                  </button>
                </form>
              )}
            </div>

            {/* Right: Direct Contact Hub */}
            <aside
              id="contact"
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 min-w-0"
            >
              <p className="text-xs sm:text-sm font-semibold text-blue-700 tracking-wide">
                05. Direct Contacts
              </p>
              <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Call TOGIC TECHNOLOGIES Dispatch
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Tap any phone line below to call directly from your phone, or
                copy the number for later.
              </p>

              <div className="mt-6 space-y-3.5">
                {CONTACT_LINES.map((line) => {
                  const isCopied = copiedPhoneId === line.id;
                  return (
                    <div
                      key={line.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-medium">{line.label}</span>
                        <span>{line.role}</span>
                      </div>

                      <PhoneLink
                        phone={line.raw}
                        aria-label={`Call ${line.formatted}`}
                        className="mt-1.5 inline-block font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 hover:text-blue-700 transition-colors"
                      >
                        {line.formatted}
                      </PhoneLink>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <PhoneLink
                          phone={line.raw}
                          aria-label={`Call ${line.role} at ${line.formatted}`}
                          className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                        >
                          <Phone
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Call Now</span>
                        </PhoneLink>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyPhone(line.id, line.formatted)
                          }
                          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Copy
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 pt-5 border-t border-slate-200 text-xs sm:text-sm text-slate-600">
                <p className="font-semibold tracking-[0.06em] [word-spacing:0.16em] leading-relaxed text-slate-900">
                  Motto: &ldquo;{COMPANY_INFO.motto}&rdquo;
                </p>
                <p className="mt-2">
                  Available for bench device repairs, on-site electrical and
                  solar installations, perimeter security setups, and equipment
                  deliveries.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#060816] text-slate-300 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 pb-8 border-b border-slate-800/80">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={COMPANY_INFO.logoPath}
                alt="TOGIC TECHNOLOGIES emblem"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-lg object-contain bg-[#060616] shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display font-bold text-white text-base">
                  {COMPANY_INFO.name}
                </p>
                <p className="mt-1 text-xs tracking-[0.08em] [word-spacing:0.18em] text-slate-400">
                  {COMPANY_INFO.motto}
                </p>
              </div>
            </div>

            <nav
              aria-label="Footer Navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"
            >
              {[
                { id: 'services', label: 'Services' },
                { id: 'divisions', label: 'Divisions' },
                { id: 'standards', label: 'Standards' },
                { id: 'quote', label: 'Place Order' },
                { id: 'contact', label: 'Contacts' },
              ].map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateSection(link.id);
                  }}
                  className="text-slate-300 hover:text-white transition-colors py-1"
                >
                  {link.label}
                </a>
              ))}

              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-sky-400 transition-colors py-1 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Admin Portal</span>
              </button>
            </nav>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-slate-400">
            <p>
              &copy; {new Date().getFullYear()} {COMPANY_INFO.name}. All rights
              reserved.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono tabular-nums">
              {CONTACT_LINES.map((line) => (
                <PhoneLink
                  key={line.id}
                  phone={line.raw}
                  aria-label={`Call ${line.formatted}`}
                  className="text-slate-300 hover:text-sky-400 transition-colors py-1"
                >
                  {line.formatted}
                </PhoneLink>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
