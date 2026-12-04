import React, { useMemo, useState } from 'react';
import type { InventoryItem, Order, OrderStatus, Product } from '../../types.ts';
import { Modal } from '../Modal.tsx';

interface BusinessOperationsViewProps {
  orders: Order[];
  products: Product[];
  inventory: InventoryItem[];
  mode?: 'dashboard' | 'orders';
  onTransitionOrder: (
    orderId: string,
    payload: {
      nextStatus: OrderStatus;
      proposedWindow?: string;
      proposedReason?: string;
    }
  ) => Promise<void>;
  onRecordMovement: (
    itemId: string,
    payload: { type: 'receipt' | 'wastage'; quantity: number; reason: string }
  ) => Promise<void>;
  onOpenInventory: () => void;
}

export const BusinessOperationsView: React.FC<BusinessOperationsViewProps> = ({
  orders,
  products,
  inventory,
  mode = 'dashboard',
  onTransitionOrder,
  onRecordMovement,
  onOpenInventory,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'submitted' | 'preparing' | 'ready' | 'fulfilled'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [changeModalOrder, setChangeModalOrder] = useState<Order | null>(null);
  const [proposedWindow, setProposedWindow] = useState('Sun, Dec 6 (10:00–13:00)');
  const [proposedReason, setProposedReason] = useState('Batch oven schedule adjustment');

  const [stockModalType, setStockModalType] = useState<'receipt' | 'wastage' | null>(null);
  const [stockItemId, setStockItemId] = useState<string>(inventory[0]?.id || '');
  const [stockQty, setStockQty] = useState<string>('5');
  const [stockReason, setStockReason] = useState<string>('');

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.onHand <= i.threshold),
    [inventory]
  );

  const confirmedOrders = useMemo(
    () => orders.filter((o) => !['cancelled', 'rejected'].includes(o.orderStatus)),
    [orders]
  );

  const pendingCount = orders.filter((o) => o.orderStatus === 'submitted').length;
  const preparingCount = orders.filter((o) => o.orderStatus === 'preparing').length;
  const readyCount = orders.filter((o) => o.orderStatus === 'ready').length;
  const fulfilledCount = orders.filter((o) => o.orderStatus === 'fulfilled').length;

  const totalCap = products.reduce((acc, p) => acc + (p.status === 'published' ? p.dailyCapacityCap : 0), 0) || 20;
  const remainingSlots = products.reduce(
    (acc, p) => acc + (p.slots[0]?.remaining ?? 0),
    0
  );
  const usedSlots = Math.max(0, totalCap - remainingSlots);

  const filteredOrders = useMemo(() => {
    if (filterStatus === 'all') return orders;
    return orders.filter((o) => o.orderStatus === filterStatus);
  }, [orders, filterStatus]);

  const handleTransition = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyId(orderId);
    setToast(null);
    try {
      await onTransitionOrder(orderId, { nextStatus });
      setToast(`Order #${orderId} updated to ${nextStatus.replace('_', ' ')}.`);
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : 'Transition failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeModalOrder) return;
    setBusyId(changeModalOrder.id);
    try {
      await onTransitionOrder(changeModalOrder.id, {
        nextStatus: 'change_requested',
        proposedWindow,
        proposedReason,
      });
      setToast(`Proposed new window sent to ${changeModalOrder.customerName}.`);
      setChangeModalOrder(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitStockModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalType || !stockItemId) return;
    setBusyId(stockItemId);
    try {
      await onRecordMovement(stockItemId, {
        type: stockModalType,
        quantity: Number(stockQty),
        reason:
          stockReason.trim() ||
          (stockModalType === 'receipt' ? 'Supplier delivery' : 'End-of-day wastage'),
      });
      setToast(
        stockModalType === 'receipt'
          ? 'Stock receipt recorded and ledger updated.'
          : 'Wastage logged and deducted from available stock.'
      );
      setStockModalType(null);
      setStockReason('');
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : 'Stock update failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <header className="bg-light-surface border-b border-light-outline-variant px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {mode === 'orders' ? 'Business Orders & Fulfillment' : 'Operations & Preparation Queue'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Confirmed demand, daily capacity, and raw material readiness
          </p>
        </div>
        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={() => {
              setStockItemId(inventory[0]?.id || '');
              setStockQty('1');
              setStockReason('End-of-day unsold');
              setStockModalType('wastage');
            }}
            className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary bg-light-surface-container-lowest whitespace-nowrap"
          >
            Log Wastage
          </button>
          <button
            type="button"
            onClick={() => {
              setStockItemId(inventory[0]?.id || '');
              setStockQty('10');
              setStockReason('Supplier delivery');
              setStockModalType('receipt');
            }}
            className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
          >
            + Receive Stock
          </button>
        </div>
      </header>

      <main className="flex-1 w-full p-md sm:p-lg md:p-xl flex flex-col gap-xl max-w-[1200px]">
        {toast && (
          <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md flex items-center justify-between">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="underline text-label-sm">
              Dismiss
            </button>
          </div>
        )}

        {/* Top 4 Operational Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Confirmed Orders Due
            </span>
            <span className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              {confirmedOrders.length}
            </span>
            <span className="font-label text-label-sm text-light-secondary">
              Active upcoming windows
            </span>
          </div>

          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Daily Capacity Used
            </span>
            <span className="font-mono text-headline-lg text-light-primary tabular-nums">
              {usedSlots} / {totalCap}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {remainingSlots} slots remaining
            </span>
          </div>

          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Low-Stock Alerts
            </span>
            <span
              className={`font-mono text-headline-lg tabular-nums ${
                lowStockItems.length > 0 ? 'text-light-error' : 'text-light-secondary'
              }`}
            >
              {lowStockItems.length}
            </span>
            <span
              className={`font-label text-label-sm truncate ${
                lowStockItems.length > 0 ? 'text-light-error' : 'text-light-secondary'
              }`}
            >
              {lowStockItems.length > 0
                ? lowStockItems.map((i) => i.name).join(', ')
                : 'All stock healthy'}
            </span>
          </div>

          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Weekly Fulfilled
            </span>
            <span className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              {62 + fulfilledCount}
            </span>
            <span className="font-label text-label-sm text-light-secondary">
              98.4% on-time rate
            </span>
          </div>
        </section>

        {/* Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
          {/* Preparation Queue */}
          <section className="lg:col-span-8 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container flex flex-wrap items-center justify-between gap-md">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Preparation Queue — Sat, Dec 5
              </h2>
              <div className="flex flex-wrap items-center gap-xs">
                {[
                  { key: 'all' as const, label: `All (${orders.length})` },
                  { key: 'submitted' as const, label: `Pending (${pendingCount})` },
                  { key: 'preparing' as const, label: `Preparing (${preparingCount})` },
                  { key: 'ready' as const, label: `Ready (${readyCount})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilterStatus(f.key)}
                    className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                      filterStatus === f.key
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="p-xl text-center text-body-md text-light-on-surface-variant">
                No orders match this status filter.
              </div>
            ) : (
              <div className="divide-y divide-light-surface-container">
                {filteredOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md"
                  >
                    <div className="flex flex-col gap-xs">
                      <div className="flex flex-wrap items-center gap-sm">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          #{order.id}
                        </span>
                        <span
                          className={`px-sm py-xs rounded-full font-label text-label-sm ${
                            order.orderStatus === 'preparing' ||
                            order.orderStatus === 'ready' ||
                            order.orderStatus === 'fulfilled' ||
                            order.orderStatus === 'accepted'
                              ? 'bg-light-secondary-container text-light-on-secondary-container'
                              : order.orderStatus === 'cancelled' ||
                                  order.orderStatus === 'rejected'
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-light-surface-variant text-light-on-surface-variant'
                          }`}
                        >
                          {order.orderStatus.replace('_', ' ')}
                        </span>
                        <span className="font-label text-label-sm text-light-secondary">
                          {order.paymentStatus === 'paid'
                            ? 'Paid'
                            : order.paymentStatus === 'pay_at_pickup'
                              ? 'Pay at Pickup'
                              : order.paymentStatus}
                        </span>
                      </div>

                      <div className="font-headline text-title-md text-light-on-surface">
                        {order.quantity} × {order.productTitle}
                      </div>
                      <div className="font-body text-body-md text-light-on-surface-variant">
                        Customer: {order.customerName} ·{' '}
                        {order.fulfillmentMethod === 'delivery' ? 'Delivery' : 'Pickup'}{' '}
                        {order.windowLabel}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-sm shrink-0">
                      {order.orderStatus === 'submitted' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleTransition(order.id, 'rejected')}
                            className="px-md py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => setChangeModalOrder(order)}
                            className="px-md py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary"
                          >
                            Propose Change
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleTransition(order.id, 'accepted')}
                            className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                          >
                            Accept Order
                          </button>
                        </>
                      )}

                      {order.orderStatus === 'accepted' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleTransition(order.id, 'preparing')}
                          className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                        >
                          Start Preparing
                        </button>
                      )}

                      {order.orderStatus === 'preparing' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleTransition(order.id, 'ready')}
                          className="px-lg py-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-md text-light-on-surface"
                        >
                          Mark Ready
                        </button>
                      )}

                      {order.orderStatus === 'ready' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleTransition(order.id, 'fulfilled')}
                          className="px-lg py-sm rounded-full bg-light-secondary text-light-on-secondary font-label text-label-md"
                        >
                          Mark Fulfilled
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Raw Materials Panel */}
          <aside className="lg:col-span-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">Raw Materials</h2>
              <button
                type="button"
                onClick={onOpenInventory}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Manage
              </button>
            </div>

            <div className="flex flex-col gap-sm">
              {inventory.map((item) => {
                const isLow = item.onHand <= item.threshold;
                return (
                  <div
                    key={item.id}
                    className={`p-md rounded-md border flex items-center justify-between gap-sm ${
                      isLow
                        ? 'bg-light-error-container/40 border-light-error/30'
                        : 'bg-light-surface-container-low border-light-outline-variant'
                    }`}
                  >
                    <div>
                      <div className="font-label text-label-md text-light-on-surface">
                        {item.name}
                      </div>
                      <div
                        className={`font-body text-label-sm tabular-nums ${
                          isLow ? 'text-light-error' : 'text-light-on-surface-variant'
                        }`}
                      >
                        Threshold: {item.threshold} {item.unit}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        isLow ? 'text-light-error' : 'text-light-secondary'
                      }`}
                    >
                      {item.onHand} {item.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </main>

      {/* Propose Window Change Modal */}
      <Modal
        open={Boolean(changeModalOrder)}
        onClose={() => setChangeModalOrder(null)}
        title={`Propose Order Change — #${changeModalOrder?.id || ''}`}
        subtitle="Customer will be notified and must approve the updated window"
      >
        <form onSubmit={handleSubmitChange} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Proposed Pickup / Delivery Window
            </span>
            <input
              type="text"
              required
              value={proposedWindow}
              onChange={(e) => setProposedWindow(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Reason for Customer
            </span>
            <textarea
              rows={2}
              required
              value={proposedReason}
              onChange={(e) => setProposedReason(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setChangeModalOrder(null)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Send Proposal
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Receive / Log Wastage Modal */}
      <Modal
        open={stockModalType !== null}
        onClose={() => setStockModalType(null)}
        title={stockModalType === 'receipt' ? 'Receive Stock' : 'Log Wastage'}
        subtitle="Updates inventory balances and records an immutable stock movement"
      >
        <form onSubmit={handleSubmitStockModal} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Inventory Item</span>
            <select
              value={stockItemId}
              onChange={(e) => setStockItemId(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (On hand: {i.onHand} {i.unit})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Quantity</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              required
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Reason</span>
            <input
              type="text"
              required
              value={stockReason}
              onChange={(e) => setStockReason(e.target.value)}
              placeholder={
                stockModalType === 'receipt'
                  ? 'e.g., Morning mill delivery'
                  : 'e.g., End-of-day unsold or spoiled batch'
              }
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setStockModalType(null)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              {stockModalType === 'receipt' ? 'Confirm Receipt' : 'Confirm Wastage'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
