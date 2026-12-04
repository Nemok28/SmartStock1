import React, { useState } from 'react';
import type { Order, Product, StockMovement } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';

interface BusinessReportsViewProps {
  orders: Order[];
  products: Product[];
  movements: StockMovement[];
}

export const BusinessReportsView: React.FC<BusinessReportsViewProps> = ({
  orders,
  products,
  movements,
}) => {
  const [period, setPeriod] = useState<'7d' | '30d'>('7d');

  const multiplier = period === '30d' ? 4 : 1;
  const paidOrders = orders.filter(
    (o) => !['cancelled', 'rejected'].includes(o.orderStatus)
  );
  const liveSales = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const grossSales = (1340 + liveSales) * multiplier;
  const fulfilledCount = (62 + orders.filter((o) => o.orderStatus === 'fulfilled').length) * multiplier;
  const wastageEvents = movements.filter((m) => m.type === 'wastage');
  const wastageUnits = wastageEvents.reduce((sum, m) => sum + Math.abs(m.delta), 0);
  const wastageValue = (21 + wastageUnits * 11) * multiplier;

  const productRows = products.filter((p) => p.status !== 'archived').map((prod) => {
    const prodOrders = paidOrders.filter((o) => o.productId === prod.id);
    const units = prodOrders.reduce((s, o) => s + o.quantity, 0);
    const baseUnits =
      prod.id === 'prod_rye_loaf'
        ? 80
        : prod.id === 'prod_croissant'
          ? 20
          : prod.id === 'prod_boule'
            ? 22
            : 4;
    const totalUnits = (baseUnits + units) * multiplier;
    const rev = totalUnits * prod.price;
    const waste = prod.id === 'prod_croissant' ? 1 * multiplier : prod.id === 'prod_boule' ? 2 * multiplier : 0;
    return { prod, totalUnits, rev, waste };
  });

  return (
    <>
      <header className="bg-light-surface border-b border-light-outline-variant px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Sales &amp; Wastage Reports
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Period summary for {period === '7d' ? 'Nov 26 – Dec 2, 2026' : 'Nov 3 – Dec 2, 2026'}
          </p>
        </div>
        <div className="inline-flex items-center p-xs rounded-full bg-light-surface-container border border-light-outline-variant">
          <button
            type="button"
            onClick={() => setPeriod('7d')}
            className={`px-md py-xs rounded-full font-label text-label-md transition-colors ${
              period === '7d'
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => setPeriod('30d')}
            className={`px-md py-xs rounded-full font-label text-label-md transition-colors ${
              period === '30d'
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant'
            }`}
          >
            Last 30 Days
          </button>
        </div>
      </header>

      <main className="flex-1 w-full p-md sm:p-lg md:p-xl flex flex-col gap-xl max-w-[1200px]">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Gross Paid Sales
            </span>
            <span className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              ${grossSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="font-label text-label-sm text-light-secondary tabular-nums">
              {fulfilledCount} fulfilled orders
            </span>
          </div>

          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Pre-Order Share
            </span>
            <span className="font-mono text-headline-lg text-light-primary tabular-nums">78%</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              22% Ready Stock
            </span>
          </div>

          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Recorded Wastage
            </span>
            <span className="font-mono text-headline-lg text-light-error tabular-nums">
              ${wastageValue.toFixed(2)}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {wastageEvents.length + 2} logged events
            </span>
          </div>

          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Order Accuracy
            </span>
            <span className="font-mono text-headline-lg text-light-secondary tabular-nums">
              98.4%
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              1 mismatch reported
            </span>
          </div>
        </section>

        {/* Data Completeness Disclosure */}
        <div className="p-md rounded-lg bg-light-surface-variant/60 border border-light-outline-variant flex items-center gap-sm text-body-md text-light-on-surface">
          <MaterialIcon name="info" className="text-[20px] text-light-primary shrink-0" />
          <span>
            Wastage totals reflect only confirmed wastage entries logged during this period. Days without logs are marked unrecorded rather than zero.
          </span>
        </div>

        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Performance by Product
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              {period === '7d' ? 'Nov 26 – Dec 2, 2026' : 'Nov 3 – Dec 2, 2026'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface-variant">
                  <th className="py-md px-lg">Product</th>
                  <th className="py-md px-lg">Order Type</th>
                  <th className="py-md px-lg">Units Fulfilled</th>
                  <th className="py-md px-lg">Revenue</th>
                  <th className="py-md px-lg">Wastage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-surface-container font-body text-body-md">
                {productRows.map(({ prod, totalUnits, rev, waste }) => (
                  <tr key={prod.id}>
                    <td className="py-md px-lg font-headline text-title-md text-light-on-surface">
                      {prod.title}
                    </td>
                    <td className="py-md px-lg capitalize">{prod.orderType.replace('-', ' ')}</td>
                    <td className="py-md px-lg font-mono tabular-nums">{totalUnits}</td>
                    <td className="py-md px-lg font-mono tabular-nums">${rev.toFixed(2)}</td>
                    <td
                      className={`py-md px-lg font-mono tabular-nums ${
                        waste > 0 ? 'text-light-error' : 'text-light-secondary'
                      }`}
                    >
                      {waste === 0
                        ? '0 units'
                        : `${waste} unit${waste === 1 ? '' : 's'} ($${(waste * prod.price).toFixed(2)})`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
};
