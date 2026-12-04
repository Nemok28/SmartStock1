import React, { useEffect, useState } from 'react';
import type { Business, FulfillmentMethod, Order, Product } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';
import { ResilientImage } from '../ResilientImage.tsx';

interface ProductDetailViewProps {
  product: Product;
  business: Business;
  defaultFulfillment: FulfillmentMethod;
  onFulfillmentChange?: (method: FulfillmentMethod) => void;
  onBack: () => void;
  onViewSeller: (businessId: string) => void;
  onViewOrders: () => void;
  onSubmitOrder: (payload: {
    productId: string;
    quantity: number;
    fulfillmentMethod: FulfillmentMethod;
    slotId?: string;
    paymentMode: 'card' | 'pay_at_pickup';
    idempotencyKey: string;
  }) => Promise<Order>;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  business,
  defaultFulfillment,
  onFulfillmentChange,
  onBack,
  onViewSeller,
  onViewOrders,
  onSubmitOrder,
}) => {
  const resolveInitialFulfillment = (preferred: FulfillmentMethod): FulfillmentMethod =>
    product.fulfillmentMethods.includes(preferred)
      ? preferred
      : product.fulfillmentMethods[0] || 'pickup';

  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>(() =>
    resolveInitialFulfillment(defaultFulfillment)
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string>(product.slots[0]?.id || '');
  const [qty, setQty] = useState<number>(Math.min(2, product.maxQtyPerOrder));
  const [paymentMode, setPaymentMode] = useState<'card' | 'pay_at_pickup'>('card');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `key_${Date.now()}_${Math.random()}`
  );

  useEffect(() => {
    setFulfillment(resolveInitialFulfillment(defaultFulfillment));
    setSelectedSlotId(product.slots[0]?.id || '');
    setQty(Math.min(2, product.maxQtyPerOrder));
    setConfirmedOrder(null);
    setErrorMsg(null);
    setIdempotencyKey(`key_${Date.now()}_${Math.random()}`);
  }, [product.id, defaultFulfillment]);

  const handleSelectFulfillment = (method: FulfillmentMethod) => {
    setFulfillment(method);
    onFulfillmentChange?.(method);
  };

  const activeSlot = product.slots.find((s) => s.id === selectedSlotId) || product.slots[0];
  const remainingCount =
    product.orderType === 'ready-stock'
      ? product.stockOnHand ?? 0
      : activeSlot?.remaining ?? product.dailyCapacityCap;

  const fee = fulfillment === 'delivery' ? product.deliveryFee : 0;
  const subtotal = product.price * qty;
  const total = subtotal + fee;
  const isUnavailable =
    product.status !== 'published' || business.status !== 'approved' || remainingCount < 1;

  const handleConfirm = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await onSubmitOrder({
        productId: product.id,
        quantity: qty,
        fulfillmentMethod: fulfillment,
        slotId: activeSlot?.id,
        paymentMode,
        idempotencyKey,
      });
      setConfirmedOrder(created);
      setIdempotencyKey(`key_${Date.now()}_${Math.random()}`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Contextual Sub-Header */}
      <div className="bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-[1280px] mx-auto px-md sm:px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-md min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary font-label text-label-md whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="arrow_back" className="text-[18px]" />
              <span>Back to Marketplace</span>
            </button>
            <span className="hidden sm:inline font-body text-body-md text-light-on-surface-variant truncate">
              {business.name} / {product.title}
            </span>
          </div>
          <button
            type="button"
            onClick={onViewOrders}
            className="inline-flex items-center gap-xs px-md py-sm rounded-full text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md whitespace-nowrap shrink-0"
          >
            <MaterialIcon name="receipt_long" className="text-[18px]" />
            <span>My Orders</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Product & Pre-Order Flow */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-md sm:px-lg md:px-xl py-lg sm:py-xl grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 flex flex-col gap-lg">
          <div className="relative overflow-hidden rounded-lg aspect-[16/10] bg-light-surface-container border border-light-outline-variant">
            <ResilientImage
              src={product.imageUrl}
              alt={product.title}
              className="w-full h-full object-cover"
              fallbackIcon="bakery_dining"
            />
            <span className="absolute top-md left-md inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-variant text-light-on-surface-variant font-label text-label-sm sm:text-label-md">
              {product.orderType === 'ready-stock'
                ? 'Ready Stock · Immediate Pickup'
                : `${product.orderType === 'made-to-order' ? 'Made-to-Order' : 'Pre-Order'} · ${product.leadTimeHours}h Lead Time`}
            </span>
          </div>

          <div className="flex flex-col gap-md">
            <div className="flex flex-wrap items-start justify-between gap-md">
              <div className="min-w-0">
                <h1 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface">
                  {product.title}
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant mt-xs">
                  {product.description}
                </p>
              </div>
              <span className="font-mono text-headline-md text-light-on-surface tabular-nums shrink-0">
                ${product.price.toFixed(2)}
              </span>
            </div>

            {/* Seller Attribution Card */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md p-md rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              <div className="flex items-center gap-md min-w-0">
                <div className="w-12 h-12 rounded-md overflow-hidden shrink-0 bg-light-surface-container">
                  <ResilientImage src={business.imageUrl} alt={business.name} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-xs">
                    <span className="font-headline text-title-md text-light-on-surface truncate">
                      {business.name}
                    </span>
                    <span className="inline-flex items-center px-sm py-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm shrink-0">
                      Verified
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {business.location} · {business.distanceKm} km ·{' '}
                    {product.fulfillmentMethods.includes('delivery')
                      ? 'Pickup & Local Delivery'
                      : 'Pickup Only'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onViewSeller(business.id)}
                className="px-md py-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                View Seller
              </button>
            </div>

            {/* Transparent Rules */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="p-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
                <div className="flex items-center gap-xs text-light-primary font-label text-label-md">
                  <MaterialIcon name="schedule" className="text-[18px]" />
                  <span>Cut-off &amp; Capacity</span>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {product.cutoffRule}. Maximum {product.maxQtyPerOrder} per customer order.
                </p>
              </div>
              <div className="p-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
                <div className="flex items-center gap-xs text-light-secondary font-label text-label-md">
                  <MaterialIcon name="verified_user" className="text-[18px]" />
                  <span>Cancellation Policy</span>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {product.cancellationPolicy}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Pre-Order Configurator */}
        <aside className="lg:col-span-5 p-lg sm:p-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_2px_8px_rgba(27,28,25,0.04)] flex flex-col gap-lg">
          <div className="flex items-center justify-between gap-sm pb-md border-b border-light-surface-container">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Configure {product.orderType === 'ready-stock' ? 'Order' : 'Pre-Order'}
            </h2>
            <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
              {remainingCount} {product.orderType === 'ready-stock' ? 'in stock' : 'slots left'}
            </span>
          </div>

          {/* Active Fulfillment Method */}
          <div className="flex flex-col gap-sm">
            <div className="flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-light-on-surface">
                Fulfillment Method
              </span>
              {!product.fulfillmentMethods.includes('delivery') && (
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Pickup only for this item
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
              <button
                type="button"
                disabled={!product.fulfillmentMethods.includes('pickup')}
                onClick={() => handleSelectFulfillment('pickup')}
                className={`flex items-center justify-center gap-xs py-sm px-md rounded-md border font-label text-label-md transition-colors ${
                  fulfillment === 'pickup'
                    ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface disabled:opacity-40'
                }`}
              >
                <MaterialIcon name="storefront" className="text-[18px]" />
                <span>Pickup (Free)</span>
              </button>
              <button
                type="button"
                disabled={!product.fulfillmentMethods.includes('delivery')}
                onClick={() => handleSelectFulfillment('delivery')}
                className={`flex items-center justify-center gap-xs py-sm px-md rounded-md border font-label text-label-md transition-colors ${
                  fulfillment === 'delivery'
                    ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface disabled:opacity-40'
                }`}
              >
                <MaterialIcon name="local_shipping" className="text-[18px]" />
                <span>Delivery (${product.deliveryFee.toFixed(2)})</span>
              </button>
            </div>
            <p className="font-body text-label-sm text-light-on-surface-variant">
              {fulfillment === 'delivery'
                ? `Local delivery from ${business.location} (+$${product.deliveryFee.toFixed(2)} flat fee).`
                : `Pickup counter: ${business.address}.`}
            </p>
          </div>

          {/* Date & Capacity Slot */}
          {product.slots.length > 0 && (
            <div className="flex flex-col gap-sm">
              <span className="font-label text-label-md text-light-on-surface">
                Select {fulfillment === 'delivery' ? 'Delivery' : 'Ready'} Window
              </span>
              <div className="flex flex-col gap-sm">
                {product.slots.map((slot) => {
                  const active = slot.id === activeSlot?.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={slot.remaining < 1}
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`flex items-center justify-between gap-sm p-md rounded-md border text-left transition-colors ${
                        active
                          ? 'bg-light-surface-variant border-light-primary'
                          : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary disabled:opacity-40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-label text-label-md text-light-on-surface">
                          {slot.dateLabel} · {slot.timeWindow}
                        </div>
                        <div className="font-body text-label-sm text-light-on-surface-variant">
                          {slot.cutoffLabel}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-label-md tabular-nums shrink-0 ${
                          active ? 'text-light-primary' : 'text-light-secondary'
                        }`}
                      >
                        {slot.remaining} left
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Payment Preference */}
          <div className="flex flex-col gap-sm">
            <span className="font-label text-label-md text-light-on-surface">Payment Method</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
              <button
                type="button"
                onClick={() => setPaymentMode('card')}
                className={`py-sm px-md rounded-md border font-label text-label-md transition-colors ${
                  paymentMode === 'card'
                    ? 'bg-light-surface-variant border-light-primary text-light-on-surface'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
                }`}
              >
                Pay Now (Card)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('pay_at_pickup')}
                className={`py-sm px-md rounded-md border font-label text-label-md transition-colors ${
                  paymentMode === 'pay_at_pickup'
                    ? 'bg-light-surface-variant border-light-primary text-light-on-surface'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
                }`}
              >
                {fulfillment === 'delivery' ? 'Pay on Delivery' : 'Pay at Pickup'}
              </button>
            </div>
          </div>

          {/* Quantity Stepper */}
          <div className="flex items-center justify-between gap-md py-sm border-y border-light-surface-container">
            <div>
              <span className="font-label text-label-md text-light-on-surface">Quantity</span>
              <p className="font-body text-label-sm text-light-on-surface-variant">
                Limit {product.maxQtyPerOrder} per order
              </p>
            </div>
            <div className="inline-flex items-center gap-md">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-9 h-9 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low"
              >
                <MaterialIcon name="remove" className="text-[18px]" />
              </button>
              <span className="font-mono text-title-md text-light-on-surface tabular-nums w-6 text-center">
                {qty}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQty((q) =>
                    Math.min(Math.min(product.maxQtyPerOrder, Math.max(1, remainingCount)), q + 1)
                  )
                }
                aria-label="Increase quantity"
                className="w-9 h-9 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-low"
              >
                <MaterialIcon name="add" className="text-[18px]" />
              </button>
            </div>
          </div>

          {/* Order Summary */}
          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
              <span>
                Subtotal ({qty} × ${product.price.toFixed(2)})
              </span>
              <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
              <span>{fulfillment === 'delivery' ? 'Local delivery fee' : 'Pickup fee'}</span>
              <span className="font-mono tabular-nums">${fee.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between pt-sm mt-xs border-t border-light-outline-variant font-headline text-title-lg text-light-on-surface">
              <span>Total</span>
              <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-md rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={isUnavailable || submitting}
            onClick={handleConfirm}
            className="w-full py-md px-xl rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg transition-colors duration-150"
          >
            {isUnavailable
              ? 'Currently Unavailable'
              : submitting
                ? 'Reserving Slot...'
                : `Reserve ${fulfillment === 'delivery' ? 'Delivery' : 'Pickup'} · $${total.toFixed(2)}`}
          </button>

          {confirmedOrder && (
            <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container flex items-start justify-between gap-sm">
              <div className="flex items-start gap-sm">
                <MaterialIcon name="check_circle" className="text-[20px] shrink-0 mt-0.5" />
                <div className="text-body-md">
                  <div className="font-label text-label-md">
                    Order #{confirmedOrder.id} Reserved ({confirmedOrder.fulfillmentMethod})
                  </div>
                  <p className="text-label-sm">
                    Awaiting seller confirmation. Stock &amp; capacity held for your window.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onViewOrders}
                className="font-label text-label-md underline shrink-0"
              >
                Track
              </button>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
};
