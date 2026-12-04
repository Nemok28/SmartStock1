import React, { useEffect, useMemo, useState } from 'react';
import type { Order, SupportCase } from '../../types.ts';

interface AdminSupportOrdersViewProps {
  supportCases: SupportCase[];
  orders: Order[];
  viewMode: 'orders' | 'payments' | 'complaints';
  onResolveCase: (
    caseId: string,
    payload: { refundAmount: number; reason: string }
  ) => Promise<void>;
}

export const AdminSupportOrdersView: React.FC<AdminSupportOrdersViewProps> = ({
  supportCases,
  orders,
  viewMode,
  onResolveCase,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(supportCases[0]?.id || '');
  const [refundAmount, setRefundAmount] = useState<string>('9.50');
  const [auditReason, setAuditReason] = useState<string>(
    'Confirmed missing item on pickup handover'
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return supportCases.filter(
      (c) =>
        !q ||
        `${c.id} ${c.orderId} ${c.businessName} ${c.title}`.toLowerCase().includes(q)
    );
  }, [supportCases, search]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(
      (o) =>
        !q ||
        `${o.id} ${o.businessName} ${o.customerName} ${o.productTitle}`.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const activeCase =
    supportCases.find((c) => c.id === selectedCaseId) || filteredCases[0] || supportCases[0];
  const linkedOrder = orders.find((o) => o.id === activeCase?.orderId);

  useEffect(() => {
    if (!activeCase) return;
    setRefundAmount(activeCase.requestedRefundAmount.toFixed(2));
    setAuditReason(
      activeCase.resolutionNote ||
        (activeCase.requestedRefundAmount > 0
          ? 'Confirmed missing item on pickup handover'
          : 'Verified order status and resolved inquiry with customer')
    );
    setErrorMsg(null);
  }, [activeCase?.id]);

  const handleResolve = async () => {
    if (!activeCase) return;
    setBusy(true);
    setErrorMsg(null);
    setToast(null);
    try {
      await onResolveCase(activeCase.id, {
        refundAmount: Number(refundAmount) || 0,
        reason: auditReason,
      });
      setToast(
        Number(refundAmount) > 0
          ? `Refund ($${Number(refundAmount).toFixed(2)}) recorded for #${activeCase.orderId} and case #${activeCase.id} resolved.`
          : `Case #${activeCase.id} resolved and recorded in audit trail.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resolve case');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="bg-light-surface border-b border-light-outline-variant px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {viewMode === 'payments'
              ? 'Payments & Refund Reconciliation'
              : 'Orders, Refunds & Support Cases'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Investigate payment exceptions, escalations, and customer disputes
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search orders or cases"
          placeholder="Search #ORD, #CASE, or seller..."
          className="w-full sm:w-72 px-lg py-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md focus:border-light-primary focus:outline-none"
        />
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

        {/* Cases Two-Column Queue + Investigation */}
        {(viewMode === 'orders' || viewMode === 'complaints') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            <section className="lg:col-span-7 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
              <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Support &amp; Exception Queue ({filteredCases.length})
                </h2>
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Escalation Desk
                </span>
              </div>
              <div className="divide-y divide-light-surface-container">
                {filteredCases.map((sc) => {
                  const selected = sc.id === activeCase?.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setSelectedCaseId(sc.id)}
                      className={`w-full text-left p-lg flex flex-col gap-xs transition-colors ${
                        selected ? 'bg-light-surface-variant/40' : 'hover:bg-light-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-sm">
                        <div className="flex items-center gap-sm">
                          <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
                            #{sc.id}
                          </span>
                          <span
                            className={`px-sm py-xs rounded-full font-label text-label-sm ${
                              sc.status === 'Refund Escalated'
                                ? 'bg-light-error-container text-light-on-error-container'
                                : sc.status === 'Resolved'
                                  ? 'bg-light-surface-container text-light-on-surface-variant'
                                  : 'bg-light-secondary-container text-light-on-secondary-container'
                            }`}
                          >
                            {sc.status}
                          </span>
                        </div>
                        <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                          {sc.createdAt}
                        </span>
                      </div>
                      <div className="font-headline text-title-md text-light-on-surface">
                        {sc.title}
                      </div>
                      <div className="font-body text-body-md text-light-on-surface-variant">
                        {sc.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right: Case Investigation & Refund Action */}
            {activeCase && (
              <aside className="lg:col-span-5 p-lg sm:p-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-md">
                <div className="flex items-center justify-between pb-md border-b border-light-surface-container">
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    #{activeCase.id} Resolution
                  </h2>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    ${activeCase.requestedRefundAmount.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-col gap-xs text-body-md text-light-on-surface-variant">
                  <div className="flex justify-between">
                    <span>Order Reference</span>
                    <span className="font-mono text-light-on-surface">#{activeCase.orderId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Order State</span>
                    <span className="text-light-on-surface capitalize">
                      {linkedOrder?.orderStatus.replace('_', ' ') || 'Fulfilled'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Payment State</span>
                    <span className="text-light-secondary">
                      {linkedOrder?.paymentMethodLabel || 'Paid'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Assigned Owner</span>
                    <span className="text-light-on-surface">{activeCase.assignedOwner}</span>
                  </div>
                </div>

                <label className="flex flex-col gap-xs pt-sm border-t border-light-surface-container">
                  <span className="font-label text-label-md text-light-on-surface">
                    Refund Amount ($)
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={linkedOrder?.totalAmount || 100}
                    disabled={activeCase.status === 'Resolved'}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Audit Reason (Required)
                  </span>
                  <input
                    type="text"
                    disabled={activeCase.status === 'Resolved'}
                    value={auditReason}
                    onChange={(e) => setAuditReason(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
                  />
                </label>

                {errorMsg && (
                  <div className="p-sm rounded-md bg-light-error-container text-light-on-error-container text-label-md">
                    {errorMsg}
                  </div>
                )}

                {activeCase.status === 'Resolved' ? (
                  <div className="w-full py-sm px-lg rounded-full bg-light-secondary text-light-on-secondary font-label text-label-md text-center">
                    Resolved · {activeCase.resolutionNote}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResolve}
                    className="w-full py-sm px-lg rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors"
                  >
                    {Number(refundAmount) > 0
                      ? `Approve Refund ($${Number(refundAmount).toFixed(2)}) & Resolve`
                      : 'Resolve Case'}
                  </button>
                )}
              </aside>
            )}
          </div>
        )}

        {/* Platform Orders / Payment Reconciliation Table */}
        {(viewMode === 'orders' || viewMode === 'payments') && (
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                {viewMode === 'payments'
                  ? 'Platform Payment & Refund Ledger'
                  : 'All Platform Orders'}
              </h2>
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {filteredOrders.length} records
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface-variant">
                    <th className="py-md px-lg">Order</th>
                    <th className="py-md px-lg">Seller</th>
                    <th className="py-md px-lg">Customer</th>
                    <th className="py-md px-lg">Order State</th>
                    <th className="py-md px-lg">Payment State</th>
                    <th className="py-md px-lg text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container font-body text-body-md">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-md px-lg font-mono text-mono-md tabular-nums">#{ord.id}</td>
                      <td className="py-md px-lg">{ord.businessName}</td>
                      <td className="py-md px-lg">{ord.customerName}</td>
                      <td className="py-md px-lg capitalize">
                        {ord.orderStatus.replace('_', ' ')}
                      </td>
                      <td className="py-md px-lg">
                        <span
                          className={`px-sm py-xs rounded-full font-label text-label-sm ${
                            ord.paymentStatus === 'paid'
                              ? 'bg-light-secondary-container text-light-on-secondary-container'
                              : ord.paymentStatus.includes('refund')
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-light-surface-variant text-light-on-surface-variant'
                          }`}
                        >
                          {ord.paymentMethodLabel}
                        </span>
                      </td>
                      <td className="py-md px-lg text-right font-mono tabular-nums">
                        ${ord.totalAmount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </>
  );
};
