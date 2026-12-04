import React, { useMemo, useState } from 'react';
import type { Business, FulfillmentMethod, OrderType, Product } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';
import { ResilientImage } from '../ResilientImage.tsx';

interface MarketplaceViewProps {
  businesses: Business[];
  products: Product[];
  searchQuery: string;
  fulfillment: FulfillmentMethod;
  onFulfillmentChange: (method: FulfillmentMethod) => void;
  onSelectBusiness: (businessId: string) => void;
  onSelectProduct: (productId: string) => void;
  onRequestQuote: (business: Business) => void;
  onResetSearch: () => void;
}

const DATE_OPTIONS = [
  { key: 'today', label: 'Today, Dec 3', sub: 'Ready Stock' },
  { key: 'sat', label: 'Sat, Dec 5', sub: '14 sellers open' },
  { key: 'sun', label: 'Sun, Dec 6', sub: '9 sellers open' },
];

const ORDER_TYPE_FILTERS: { key: 'all' | OrderType; label: string }[] = [
  { key: 'all', label: 'All Offers' },
  { key: 'pre-order', label: 'Pre-Order' },
  { key: 'ready-stock', label: 'Ready Stock' },
  { key: 'made-to-order', label: 'Made-to-Order' },
  { key: 'custom', label: 'Custom Request' },
];

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  businesses,
  products,
  searchQuery,
  fulfillment,
  onFulfillmentChange,
  onSelectBusiness,
  onSelectProduct,
  onRequestQuote,
  onResetSearch,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>('sat');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | OrderType>('all');

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return businesses.filter((biz) => {
      if (biz.status !== 'approved') return false;
      if (!biz.fulfillmentMethods.includes(fulfillment)) return false;

      const bizProducts = products.filter(
        (p) => p.businessId === biz.id && p.status === 'published'
      );

      const matchesOrderType =
        orderTypeFilter === 'all' ||
        bizProducts.some((p) => p.orderType === orderTypeFilter) ||
        (orderTypeFilter === 'custom' && biz.id === 'biz_linen');

      const matchesDate =
        selectedDate === 'sat' ||
        biz.dateWindows.includes(selectedDate) ||
        bizProducts.some((p) => p.slots.some((s) => s.dateKey === selectedDate));

      const haystack = [
        biz.name,
        biz.specialty,
        biz.category,
        ...bizProducts.map((p) => `${p.title} ${p.description}`),
      ]
        .join(' ')
        .toLowerCase();

      const matchesQuery = !q || haystack.includes(q);
      return matchesOrderType && matchesDate && matchesQuery;
    });
  }, [businesses, products, searchQuery, fulfillment, orderTypeFilter, selectedDate]);

  const featuredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (p.status !== 'published') return false;
        const biz = businesses.find((b) => b.id === p.businessId && b.status === 'approved');
        if (!biz) return false;
        if (!p.fulfillmentMethods.includes(fulfillment)) return false;
        if (orderTypeFilter !== 'all' && p.orderType !== orderTypeFilter) return false;
        if (!q) return true;
        return `${p.title} ${p.description} ${biz.name}`.toLowerCase().includes(q);
      })
      .slice(0, 6);
  }, [products, businesses, searchQuery, fulfillment, orderTypeFilter]);

  const handleReset = () => {
    setOrderTypeFilter('all');
    setSelectedDate('sat');
    onResetSearch();
  };

  return (
    <main className="flex-1 max-w-[1280px] w-full mx-auto px-md sm:px-lg md:px-xl py-lg sm:py-xl flex flex-col gap-xl">
      {/* Hero & Target Date Strip */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-lg pb-lg border-b border-light-outline-variant">
        <div className="flex flex-col gap-xs max-w-xl">
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
            Order ahead from local makers
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Reserve freshly prepared goods with clear cut-off times, live capacity slots, and reliable pickup or local delivery windows.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-sm shrink-0 w-full lg:w-auto">
          {DATE_OPTIONS.map((opt) => {
            const active = selectedDate === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelectedDate(opt.key)}
                className={`flex sm:flex-col items-center sm:items-start justify-between sm:justify-start px-md md:px-lg py-sm rounded-md border text-left transition-colors duration-150 ${
                  active
                    ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                    : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary text-light-on-surface'
                }`}
              >
                <span className="font-label text-label-md whitespace-nowrap">{opt.label}</span>
                <span
                  className={`font-body text-label-sm whitespace-nowrap ${
                    active ? 'text-light-on-secondary-container' : 'text-light-on-surface-variant'
                  }`}
                >
                  {opt.sub}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Order Type + Active Fulfillment Filter Bar */}
      <section aria-label="Order type filters" className="flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-sm overflow-x-auto no-scrollbar pb-xs max-w-full">
            {ORDER_TYPE_FILTERS.map((chip) => {
              const active = orderTypeFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setOrderTypeFilter(chip.key)}
                  className={`px-md sm:px-lg py-sm rounded-full font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-sm">
            <div className="inline-flex items-center gap-xs rounded-full bg-light-surface-container p-xs border border-light-outline-variant">
              <button
                type="button"
                onClick={() => onFulfillmentChange('pickup')}
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                  fulfillment === 'pickup'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <MaterialIcon name="storefront" className="text-[14px]" />
                <span>Pickup</span>
              </button>
              <button
                type="button"
                onClick={() => onFulfillmentChange('delivery')}
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                  fulfillment === 'delivery'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <MaterialIcon name="local_shipping" className="text-[14px]" />
                <span>Delivery</span>
              </button>
            </div>

            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              Showing {filteredBusinesses.length} verified maker{filteredBusinesses.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </section>

      {/* Verified Local Makers Grid */}
      <section aria-labelledby="makers-grid-title" className="flex flex-col gap-md">
        <h2 id="makers-grid-title" className="font-headline text-headline-md text-light-on-surface">
          Verified local makers ({fulfillment === 'delivery' ? 'Local Delivery' : 'Pickup'})
        </h2>

        {filteredBusinesses.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center p-lg sm:p-xl rounded-lg bg-light-surface-container-low border border-light-outline-variant gap-sm">
            <MaterialIcon name="storefront" className="text-[32px] text-light-outline" />
            <h3 className="font-headline text-title-md text-light-on-surface">No matching makers</h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Try clearing your search, switching between Pickup and Delivery, or resetting filters.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-sm mt-xs">
              <button
                type="button"
                onClick={() => onFulfillmentChange(fulfillment === 'delivery' ? 'pickup' : 'delivery')}
                className="px-lg py-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md"
              >
                Switch to {fulfillment === 'delivery' ? 'Pickup' : 'Delivery'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
              >
                Show All Offers
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg items-stretch">
            {filteredBusinesses.map((biz) => {
              const firstProd = products.find(
                (p) =>
                  p.businessId === biz.id &&
                  p.status === 'published' &&
                  p.fulfillmentMethods.includes(fulfillment)
              );
              const isPrimaryBtn = biz.id === 'biz_hearth';

              return (
                <article
                  key={biz.id}
                  className="flex flex-col justify-between gap-md p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_2px_8px_rgba(27,28,25,0.04)] h-full"
                >
                  <div className="flex flex-col gap-md">
                    <div
                      onClick={() => onSelectBusiness(biz.id)}
                      className="relative overflow-hidden rounded-md aspect-[16/9] bg-light-surface-container cursor-pointer group"
                    >
                      <ResilientImage
                        src={biz.imageUrl}
                        alt={biz.name}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                      <span className="absolute top-sm left-sm inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
                        <MaterialIcon name="verified" className="text-[14px]" filled />
                        Verified
                      </span>
                      <span
                        className={`absolute top-sm right-sm inline-flex items-center px-sm py-xs rounded-full bg-light-surface-container-lowest font-mono text-mono-md tabular-nums ${
                          biz.id === 'biz_kaya' ? 'text-light-secondary' : 'text-light-on-surface'
                        }`}
                      >
                        {biz.availabilityHighlight}
                      </span>
                    </div>

                    <header className="flex items-start justify-between gap-sm">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectBusiness(biz.id)}
                          className="text-left font-headline text-title-lg text-light-on-surface hover:text-light-primary transition-colors"
                        >
                          {biz.name}
                        </button>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {biz.specialty} · {biz.distanceKm} km
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-md whitespace-nowrap shrink-0 ${
                          biz.primaryOrderTypeBadge === 'Ready Stock'
                            ? 'bg-light-secondary-container text-light-on-secondary-container'
                            : biz.primaryOrderTypeBadge === 'Pre-Order'
                              ? 'bg-light-surface-variant text-light-on-surface-variant'
                              : 'bg-light-surface-container text-light-on-surface'
                        }`}
                      >
                        {biz.primaryOrderTypeBadge}
                      </span>
                    </header>

                    <div className="flex flex-wrap items-center gap-xs">
                      {biz.fulfillmentMethods.includes('pickup') && (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                          <MaterialIcon name="storefront" className="text-[14px]" />
                          Pickup
                        </span>
                      )}
                      {biz.fulfillmentMethods.includes('delivery') && (
                        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                          <MaterialIcon name="local_shipping" className="text-[14px]" />
                          Local Delivery
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-sm pt-sm border-t border-light-surface-container">
                    <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                      {biz.cutoffSummary}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (biz.id === 'biz_linen') {
                          onRequestQuote(biz);
                        } else if (biz.id === 'biz_hearth' && firstProd) {
                          onSelectProduct(firstProd.id);
                        } else {
                          onSelectBusiness(biz.id);
                        }
                      }}
                      className={`px-lg py-sm rounded-full font-label text-label-md whitespace-nowrap transition-colors ${
                        isPrimaryBtn
                          ? 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                          : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      {biz.primaryActionLabel}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Weekend Pre-Order Drops */}
      <section aria-labelledby="weekend-drops" className="flex flex-col gap-md">
        <div className="flex flex-wrap items-baseline justify-between gap-md">
          <h2 id="weekend-drops" className="font-headline text-headline-md text-light-on-surface">
            Weekend pre-order drops
          </h2>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Sat, Dec 5 · Active filter: {fulfillment === 'delivery' ? 'Local Delivery' : 'Pickup'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          {featuredProducts.map((prod) => {
            const biz = businesses.find((b) => b.id === prod.businessId);
            const firstSlot = prod.slots[0];
            const availText =
              prod.orderType === 'ready-stock'
                ? `${prod.stockOnHand ?? 0} in stock`
                : `${firstSlot?.remaining ?? prod.dailyCapacityCap} slots left`;

            return (
              <button
                key={prod.id}
                type="button"
                onClick={() => onSelectProduct(prod.id)}
                className="text-left flex flex-col sm:flex-row sm:items-center gap-md p-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_2px_8px_rgba(27,28,25,0.04)] hover:border-light-primary transition-colors duration-150"
              >
                <div className="w-full sm:w-24 h-40 sm:h-24 rounded-md overflow-hidden shrink-0 bg-light-surface-container">
                  <ResilientImage
                    src={prod.imageUrl}
                    alt={prod.title}
                    className="w-full h-full object-cover"
                    fallbackIcon="bakery_dining"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-xs">
                  <div className="flex items-start justify-between gap-sm">
                    <h3 className="font-headline text-title-lg text-light-on-surface">
                      {prod.title}
                    </h3>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums shrink-0">
                      ${prod.price.toFixed(2)}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {biz?.name} · Max {prod.maxQtyPerOrder} per order
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-sm pt-xs">
                    <span
                      className={`font-label text-label-md tabular-nums ${
                        prod.orderType === 'ready-stock'
                          ? 'text-light-secondary'
                          : 'text-light-primary'
                      }`}
                    >
                      {prod.orderType === 'ready-stock' ? 'Ready Stock' : 'Pre-Order'} · {availText}
                    </span>
                    <span className="font-mono text-label-sm sm:text-label-md text-light-on-surface-variant tabular-nums">
                      {fulfillment === 'delivery'
                        ? `Delivery +$${prod.deliveryFee.toFixed(2)}`
                        : firstSlot
                          ? `${firstSlot.dateLabel.split(',')[0]} ${firstSlot.timeWindow}`
                          : prod.cutoffRule}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
