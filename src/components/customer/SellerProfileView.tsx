import React from 'react';
import type { Business, FulfillmentMethod, Product } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';
import { ResilientImage } from '../ResilientImage.tsx';

interface SellerProfileViewProps {
  business: Business;
  allBusinesses: Business[];
  products: Product[];
  fulfillment: FulfillmentMethod;
  onFulfillmentChange: (method: FulfillmentMethod) => void;
  onBack: () => void;
  onSelectBusiness: (id: string) => void;
  onSelectProduct: (id: string) => void;
  onRequestQuote: (biz: Business) => void;
}

export const SellerProfileView: React.FC<SellerProfileViewProps> = ({
  business,
  allBusinesses,
  products,
  fulfillment,
  onFulfillmentChange,
  onBack,
  onSelectBusiness,
  onSelectProduct,
  onRequestQuote,
}) => {
  const sellerProducts = products.filter(
    (p) => p.businessId === business.id && p.status === 'published'
  );
  const matchingProducts = sellerProducts.filter((p) =>
    p.fulfillmentMethods.includes(fulfillment)
  );
  const displayedProducts = matchingProducts.length > 0 ? matchingProducts : sellerProducts;
  const approvedSellers = allBusinesses.filter((b) => b.status === 'approved');

  return (
    <main className="flex-1 max-w-[1280px] w-full mx-auto px-md sm:px-lg md:px-xl py-lg sm:py-xl flex flex-col gap-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary font-label text-label-md self-start"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
          <span>Back to Marketplace</span>
        </button>

        <div className="flex items-center gap-xs overflow-x-auto no-scrollbar max-w-full pb-xs">
          {approvedSellers.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectBusiness(s.id)}
              className={`px-md py-xs rounded-full font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
                s.id === business.id
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Seller Header Card */}
      <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-lg md:p-xl grid grid-cols-1 lg:grid-cols-12 gap-lg items-center">
        <div className="lg:col-span-5 aspect-[16/10] rounded-md overflow-hidden bg-light-surface-container">
          <ResilientImage src={business.imageUrl} alt={business.name} className="w-full h-full object-cover" />
        </div>
        <div className="lg:col-span-7 flex flex-col gap-md">
          <div className="flex flex-wrap items-center gap-sm">
            <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
              <MaterialIcon name="verified" className="text-[14px]" filled />
              Verified Seller
            </span>
            <span className="font-label text-label-md text-light-on-surface-variant">
              {business.category} · {business.distanceKm} km
            </span>
          </div>

          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">{business.name}</h1>
            <p className="font-body text-body-lg text-light-on-surface-variant mt-xs">
              {business.specialty} — Operated by {business.ownerName} at {business.address}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md pt-sm border-t border-light-surface-container">
            <div>
              <div className="font-label text-label-md text-light-on-surface">Fulfillment &amp; Cut-off</div>
              <div className="font-body text-body-md text-light-on-surface-variant">
                {business.fulfillmentMethods.map((m) => (m === 'pickup' ? 'Pickup' : 'Local Delivery')).join(' & ')} · {business.cutoffSummary}
              </div>
            </div>
            <div>
              <div className="font-label text-label-md text-light-on-surface">Cancellation Policy</div>
              <div className="font-body text-body-md text-light-on-surface-variant">
                {business.cancellationPolicy}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-sm pt-xs">
            <div
              className="inline-flex items-center p-xs rounded-full bg-light-surface-container border border-light-outline-variant"
              role="group"
              aria-label="Seller fulfillment preference"
            >
              <button
                type="button"
                disabled={!business.fulfillmentMethods.includes('pickup')}
                onClick={() => onFulfillmentChange('pickup')}
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full font-label text-label-md transition-colors disabled:opacity-40 ${
                  fulfillment === 'pickup'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                <MaterialIcon name="storefront" className="text-[16px]" />
                <span>Pickup</span>
              </button>
              <button
                type="button"
                disabled={!business.fulfillmentMethods.includes('delivery')}
                onClick={() => onFulfillmentChange('delivery')}
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full font-label text-label-md transition-colors disabled:opacity-40 ${
                  fulfillment === 'delivery'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                <MaterialIcon name="local_shipping" className="text-[16px]" />
                <span>Delivery</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onRequestQuote(business)}
              className="px-lg py-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-md"
            >
              Request Custom Quote
            </button>
          </div>
        </div>
      </section>

      {/* Seller Catalogue */}
      <section className="flex flex-col gap-md">
        <div className="flex flex-wrap items-baseline justify-between gap-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Available Offerings ({displayedProducts.length})
          </h2>
          {matchingProducts.length === 0 && sellerProducts.length > 0 && (
            <span className="font-label text-label-md text-light-primary">
              Showing Pickup offerings (Delivery unavailable for these items)
            </span>
          )}
        </div>

        {displayedProducts.length === 0 ? (
          <div className="p-lg sm:p-xl rounded-lg bg-light-surface-container-low border border-light-outline-variant text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No published offerings at the moment. You can submit a custom quote enquiry above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
            {displayedProducts.map((prod) => {
              const slot = prod.slots[0];
              return (
                <article
                  key={prod.id}
                  className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-md"
                >
                  <div className="flex flex-col sm:flex-row gap-md">
                    <div className="w-full sm:w-24 h-40 sm:h-24 rounded-md overflow-hidden shrink-0 bg-light-surface-container">
                      <ResilientImage src={prod.imageUrl} alt={prod.title} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-sm">
                        <h3 className="font-headline text-title-lg text-light-on-surface">
                          {prod.title}
                        </h3>
                        <span className="font-mono text-title-md text-light-on-surface tabular-nums shrink-0">
                          ${prod.price.toFixed(2)}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant mt-xs line-clamp-2">
                        {prod.description}
                      </p>
                      <div className="flex flex-wrap gap-xs mt-sm">
                        {prod.fulfillmentMethods.includes('pickup') && (
                          <span className="px-sm py-xs rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm">
                            Pickup · Free
                          </span>
                        )}
                        {prod.fulfillmentMethods.includes('delivery') && (
                          <span className="px-sm py-xs rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm">
                            Delivery · +${prod.deliveryFee.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-sm pt-sm border-t border-light-surface-container">
                    <span className="font-label text-label-md text-light-primary tabular-nums">
                      {prod.orderType === 'ready-stock'
                        ? `Ready Stock · ${prod.stockOnHand ?? 0} available`
                        : `${prod.orderType === 'made-to-order' ? 'Made-to-Order' : 'Pre-Order'} · ${slot?.remaining ?? prod.dailyCapacityCap} slots left`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(prod.id)}
                      className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
                    >
                      Configure Order
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
