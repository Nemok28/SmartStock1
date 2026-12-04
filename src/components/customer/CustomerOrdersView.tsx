import React, { useMemo, useState } from 'react';
import type { Order } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';
import { Modal } from '../Modal.tsx';

interface CustomerOrdersViewProps {
  orders: Order[];
  onApproveChange: (orderId: string) => Promise<void>;
  onCancelOrder: (orderId: string, reason?: string) => Promise<void>;
  onOpenSupportCase: (payload: {
    orderId: string;
    title: string;
    description: string;
    requestedRefundAmount?: number;
  }) => Promise<void>;
  onExploreMarketplace: () => void;
}

const ACTIVE_STATUSES = ['submitted', 'accepted', 'change_requested', 'preparing', 'ready'];

function statusBadgeStyle(status: string): string {
  switch (status) {
    case 'preparing':
    case 'ready':
    case 'fulfilled':
    case 'accepted':
      return 'bg-light-secondary-container text-light-on-secondary-container';
    case 'change_requested':
      return 'bg-light-surface-variant text-light-primary';
    case 'cancelled':
    case 'rejected':
      return 'bg-light-error-container text-light-on-error-container';
    default:
      return 'bg-light-surface-container text-light-on-surface-variant';
  }
}

function formatStatusLabel(status: string): string {
  return status
    .split('_')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' ');
}

export const CustomerOrdersView: React.FC<CustomerOrdersViewProps> = ({
  orders,
  onApproveChange,
  onCancelOrder,
  onOpenSupportCase,
  onExploreMarketplace,
}) => {
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [supportModalOrder, setSupportModalOrder] = useState<Order | null>(null);
  const [supportTitle, setSupportTitle] = useState('');
  const [supportDesc, setSupportDesc] = useState('');
  const [supportRefund, setSupportRefund] = useState('');

  const activeOrders = useMemo(
    () => orders.filter((o) => ACTIVE_STATUSES.includes(o.orderStatus)),
    [orders]
  );
  const pastOrders = useMemo(
    () => orders.filter((o) => !ACTIVE_STATUSES.includes(o.orderStatus)),
    [orders]
  );

  const displayedList = tab === 'active' ? activeOrders : pastOrders;
  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) || displayedList[0] || orders[0];

  const handleApprove = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      await onApproveChange(orderId);
      setFeedback(`Approved updated window for #${orderId}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      await onCancelOrder(orderId, 'Cancelled by customer');
      setFeedback(`Order #${orderId} cancelled and capacity released.`);
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to cancel');
    } finally {
      setBusyId(null);
    }
  };

  const submitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportModalOrder) return;
    setBusyId(supportModalOrder.id);
    try {
      await onOpenSupportCase({
        orderId: supportModalOrder.id,
        title: supportTitle || `Issue with #${supportModalOrder.id}`,
        description: supportDesc || 'Customer requested assistance with this order.',
        requestedRefundAmount: Number(supportRefund) || 0,
      });
      setFeedback(`Support case opened for #${supportModalOrder.id}.`);
      setSupportModalOrder(null);
      setSupportTitle('');
      setSupportDesc('');
      setSupportRefund('');
    } finally {
      setBusyId(null);
    }
  };

  const stepIndex = (orderStatus: string) => {
    if (orderStatus === 'submitted' || orderStatus === 'change_requested') return 1;
    if (orderStatus === 'accepted') return 2;
    if (orderStatus === 'preparing') return 3;
    if (orderStatus === 'ready' || orderStatus === 'fulfilled') return 4;
    return 0;
  };

  return (
    <main className="flex-1 max-w-[1280px] w-full mx-auto px-md sm:px-lg md:px-xl py-lg sm:py-xl flex flex-col gap-xl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-md pb-lg border-b border-light-outline-variant">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">My Orders</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Track live preparation status, payment state, and pickup or delivery windows
          </p>
        </div>
        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-lg py-sm rounded-full font-label text-label-md transition-colors ${
              tab === 'active'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
            }`}
          >
            Active ({activeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-lg py-sm rounded-full font-label text-label-md transition-colors ${
              tab === 'history'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
            }`}
          >
            Past Orders ({pastOrders.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-label-sm">
            Dismiss
          </button>
        </div>
      )}

      {displayedList.length === 0 ? (
        <div className="p-xl rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col items-center text-center gap-sm">
          <MaterialIcon name="receipt_long" className="text-[32px] text-light-outline" />
          <h2 className="font-headline text-title-md text-light-on-surface">
            No {tab === 'active' ? 'active' : 'past'} orders yet
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Explore local verified makers to place a pre-order or ready-stock pickup.
          </p>
          <button
            type="button"
            onClick={onExploreMarketplace}
            className="mt-xs px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
          >
            Browse Marketplace
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
          <div className="lg:col-span-7 flex flex-col gap-md">
            {displayedList.map((order) => {
              const isSelected = selectedOrder?.id === order.id;
              const currentStep = stepIndex(order.orderStatus);
              const isChangeReq = order.orderStatus === 'change_requested';

              return (
                <article
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`p-lg rounded-lg bg-light-surface-container-lowest border shadow-[0_2px_8px_rgba(27,28,25,0.04)] flex flex-col gap-md cursor-pointer transition-colors ${
                    isChangeReq || isSelected
                      ? 'border-light-primary'
                      : 'border-light-outline-variant hover:border-light-outline'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-md">
                    <div>
                      <div className="flex flex-wrap items-center gap-sm">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          #{order.id}
                        </span>
                        <span
                          className={`px-sm py-xs rounded-full font-label text-label-sm ${statusBadgeStyle(
                            order.orderStatus
                          )}`}
                        >
                          {formatStatusLabel(order.orderStatus)}
                        </span>
                        <span className="px-sm py-xs rounded-full bg-light-surface-container text-light-secondary font-label text-label-sm">
                          {order.paymentStatus === 'paid'
                            ? 'Payment: Paid'
                            : order.paymentStatus === 'pay_at_pickup'
                              ? 'Pay at Pickup'
                              : formatStatusLabel(order.paymentStatus)}
                        </span>
                      </div>
                      <h2 className="font-headline text-title-lg text-light-on-surface mt-xs">
                        {order.businessName}
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {order.quantity} × {order.productTitle} ·{' '}
                        {order.fulfillmentMethod === 'delivery' ? 'Delivery' : 'Pickup'}{' '}
                        {order.windowLabel}
                      </p>
                    </div>
                    <span className="font-mono text-title-md text-light-on-surface tabular-nums shrink-0">
                      ${order.totalAmount.toFixed(2)}
                    </span>
                  </div>

                  {tab === 'active' && !isChangeReq && (
                    <div className="grid grid-cols-4 gap-xs pt-sm border-t border-light-surface-container">
                      {['Submitted', 'Accepted', 'Preparing', 'Ready'].map((lbl, idx) => {
                        const stepNum = idx + 1;
                        const isDone = currentStep > stepNum || order.orderStatus === 'ready';
                        const isCurrent = currentStep === stepNum && order.orderStatus !== 'ready';
                        return (
                          <div key={lbl} className="flex flex-col gap-xs">
                            <div
                              className={`h-1.5 rounded-full ${
                                isDone
                                  ? 'bg-light-secondary'
                                  : isCurrent
                                    ? 'bg-light-primary'
                                    : 'bg-light-surface-container-high'
                              }`}
                            />
                            <span
                              className={`font-label text-label-sm ${
                                isDone
                                  ? 'text-light-secondary'
                                  : isCurrent
                                    ? 'text-light-primary'
                                    : 'text-light-outline'
                              }`}
                            >
                              {lbl}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {isChangeReq && (
                    <>
                      <div className="p-md rounded-md bg-light-surface-variant/60 text-light-on-surface text-body-md">
                        <span className="font-label text-label-md text-light-primary">
                          Seller proposal:{' '}
                        </span>
                        {order.proposedReason} ({order.proposedWindow})
                      </div>
                      <div className="flex items-center justify-end gap-sm">
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancel(order.id);
                          }}
                          className="px-md py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
                        >
                          Cancel Order
                        </button>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApprove(order.id);
                          }}
                          className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                        >
                          Approve New Window
                        </button>
                      </div>
                    </>
                  )}

                  {!isChangeReq && (
                    <div className="flex flex-wrap items-center justify-between gap-sm pt-xs">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        {order.cancellationNote}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrderId(order.id);
                          setSupportModalOrder(order);
                        }}
                        className="px-md py-xs rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary whitespace-nowrap"
                      >
                        Contact Seller / Support
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Right: Order Receipt & Support Summary */}
          {selectedOrder && (
            <aside className="lg:col-span-5 p-lg sm:p-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-md">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Order #{selectedOrder.id} Receipt
              </h2>

              <div className="flex flex-col gap-xs text-body-md text-light-on-surface-variant pb-md border-b border-light-surface-container">
                <div className="flex justify-between gap-sm">
                  <span>Seller</span>
                  <span className="text-light-on-surface font-medium text-right">
                    {selectedOrder.businessName}
                  </span>
                </div>
                <div className="flex justify-between gap-sm">
                  <span>Pickup Address</span>
                  <span className="text-light-on-surface text-right">
                    {selectedOrder.pickupAddress}
                  </span>
                </div>
                <div className="flex justify-between gap-sm">
                  <span>Ready Window</span>
                  <span className="text-light-on-surface text-right">
                    {selectedOrder.windowLabel}
                  </span>
                </div>
                <div className="flex justify-between gap-sm">
                  <span>Order Status</span>
                  <span className="text-light-secondary font-medium">
                    {formatStatusLabel(selectedOrder.orderStatus)}
                  </span>
                </div>
                <div className="flex justify-between gap-sm">
                  <span>Payment Status</span>
                  <span className="text-light-secondary font-medium">
                    {selectedOrder.paymentMethodLabel}
                  </span>
                </div>
              </div>

              <div className="flex justify-between font-headline text-title-md text-light-on-surface">
                <span>
                  {selectedOrder.paymentStatus === 'paid' ? 'Total Paid' : 'Order Total'}
                </span>
                <span className="font-mono tabular-nums">
                  ${selectedOrder.totalAmount.toFixed(2)}
                </span>
              </div>

              <div className="flex flex-col gap-xs pt-sm border-t border-light-surface-container">
                <span className="font-label text-label-md text-light-on-surface">
                  Status Timeline
                </span>
                <ul className="flex flex-col gap-xs text-label-sm text-light-on-surface-variant">
                  {selectedOrder.history.map((h, i) => (
                    <li key={i} className="flex justify-between gap-sm">
                      <span>
                        {formatStatusLabel(h.status)} · {h.actor}
                      </span>
                      <span className="font-mono tabular-nums">{h.timestamp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-sm pt-xs">
                {['submitted', 'accepted', 'change_requested'].includes(
                  selectedOrder.orderStatus
                ) && (
                  <button
                    type="button"
                    disabled={busyId === selectedOrder.id}
                    onClick={() => handleCancel(selectedOrder.id)}
                    className="w-full py-sm px-lg rounded-full border border-light-error text-light-error hover:bg-light-error-container/30 font-label text-label-md"
                  >
                    Cancel Order
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSupportModalOrder(selectedOrder)}
                  className="w-full py-sm px-lg rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary"
                >
                  Open Support Case
                </button>
              </div>
            </aside>
          )}
        </section>
      )}

      <Modal
        open={Boolean(supportModalOrder)}
        onClose={() => setSupportModalOrder(null)}
        title={`Open Support Case — #${supportModalOrder?.id || ''}`}
        subtitle={`Escalates directly to ${supportModalOrder?.businessName || ''} and SmartStock Platform Support`}
      >
        <form onSubmit={submitSupport} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Issue Summary</span>
            <input
              type="text"
              required
              value={supportTitle}
              onChange={(e) => setSupportTitle(e.target.value)}
              placeholder="e.g., Missing item at pickup or window question"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Details</span>
            <textarea
              rows={3}
              required
              value={supportDesc}
              onChange={(e) => setSupportDesc(e.target.value)}
              placeholder="Describe what happened so support can verify with the seller..."
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Requested Refund Amount (Optional, $)
            </span>
            <input
              type="number"
              step="0.5"
              min="0"
              max={supportModalOrder?.totalAmount || 100}
              value={supportRefund}
              onChange={(e) => setSupportRefund(e.target.value)}
              placeholder="0.00"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
            />
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setSupportModalOrder(null)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId !== null}
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
            >
              Submit Case
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
};
