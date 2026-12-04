import React, { useMemo, useState } from 'react';
import type { AuditEvent, Business, SupportCase } from '../../types.ts';
import { Modal } from '../Modal.tsx';

interface AdminVerificationViewProps {
  businesses: Business[];
  supportCases: SupportCase[];
  auditEvents: AuditEvent[];
  viewMode: 'applications' | 'businesses' | 'audit';
  onBusinessDecision: (
    businessId: string,
    payload: {
      decision: 'approved' | 'rejected' | 'info_requested' | 'suspended';
      reason: string;
    }
  ) => Promise<void>;
}

export const AdminVerificationView: React.FC<AdminVerificationViewProps> = ({
  businesses,
  supportCases,
  auditEvents,
  viewMode,
  onBusinessDecision,
}) => {
  const [search, setSearch] = useState('');
  const [decisionTarget, setDecisionTarget] = useState<{
    biz: Business;
    decision: 'approved' | 'rejected' | 'info_requested' | 'suspended';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pendingBusinesses = useMemo(
    () =>
      businesses.filter((b) => {
        const isPending = b.status === 'pending' || b.status === 'info_requested';
        const q = search.trim().toLowerCase();
        return isPending && (!q || `${b.name} ${b.ownerName} ${b.category}`.toLowerCase().includes(q));
      }),
    [businesses, search]
  );

  const verifiedBusinesses = useMemo(
    () =>
      businesses.filter((b) => {
        const isActiveOrSuspended = b.status === 'approved' || b.status === 'suspended';
        const q = search.trim().toLowerCase();
        return (
          isActiveOrSuspended &&
          (!q || `${b.name} ${b.ownerName} ${b.category}`.toLowerCase().includes(q))
        );
      }),
    [businesses, search]
  );

  const filteredAudit = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditEvents.filter(
      (a) =>
        !q ||
        `${a.actor} ${a.action} ${a.targetName} ${a.reason}`.toLowerCase().includes(q)
    );
  }, [auditEvents, search]);

  const openCasesCount = supportCases.filter((c) => c.status !== 'Resolved').length;

  const openDecisionModal = (
    biz: Business,
    decision: 'approved' | 'rejected' | 'info_requested' | 'suspended'
  ) => {
    setDecisionTarget({ biz, decision });
    setReason(
      decision === 'approved'
        ? 'Permit, tax document, and owner ID verified'
        : decision === 'info_requested'
          ? 'Please upload updated municipal food-safety permit'
          : decision === 'suspended'
            ? 'Temporary operational compliance review'
            : 'Incomplete verification documentation'
    );
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setBusy(true);
    try {
      await onBusinessDecision(decisionTarget.biz.id, {
        decision: decisionTarget.decision,
        reason,
      });
      setToast(
        `${decisionTarget.biz.name} marked as ${decisionTarget.decision.replace('_', ' ')}. Audit event recorded.`
      );
      setDecisionTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="bg-light-surface border-b border-light-outline-variant px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {viewMode === 'businesses'
              ? 'Verified & Active Businesses'
              : viewMode === 'audit'
                ? 'Append-Only Audit Trail'
                : 'Business Verification & Oversight'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Review seller onboarding evidence, moderate listings, and inspect audit trails
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search businesses or audit logs"
          placeholder="Search business, owner, or reason..."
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

        {/* Top Oversight Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Pending Applications
            </span>
            <span className="font-mono text-headline-lg text-light-primary tabular-nums">
              {pendingBusinesses.length}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Avg review: 14h
            </span>
          </div>
          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Active Verified Sellers
            </span>
            <span className="font-mono text-headline-lg text-light-secondary tabular-nums">
              {businesses.filter((b) => b.status === 'approved').length}
            </span>
            <span className="font-label text-label-sm text-light-secondary">
              Verified &amp; orderable
            </span>
          </div>
          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Open Support Cases
            </span>
            <span className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              {openCasesCount}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Escrow &amp; order exceptions
            </span>
          </div>
          <div className="p-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Payment Reconciliation
            </span>
            <span className="font-mono text-headline-lg text-light-secondary tabular-nums">
              99.4%
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              0 duplicate captures
            </span>
          </div>
        </section>

        {/* Pending Business Applications */}
        {viewMode === 'applications' && (
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Pending Business Applications
              </h2>
              <span className="font-label text-label-md text-light-on-surface-variant">
                Verification Queue
              </span>
            </div>
            {pendingBusinesses.length === 0 ? (
              <div className="p-xl text-center text-body-md text-light-on-surface-variant">
                All submitted business applications have been reviewed.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface-variant">
                      <th className="py-md px-lg">Applicant Business</th>
                      <th className="py-md px-lg">Category</th>
                      <th className="py-md px-lg">Evidence</th>
                      <th className="py-md px-lg">Submitted</th>
                      <th className="py-md px-lg text-right">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-surface-container font-body text-body-md">
                    {pendingBusinesses.map((biz) => (
                      <tr key={biz.id}>
                        <td className="py-md px-lg">
                          <div className="font-headline text-title-md text-light-on-surface">
                            {biz.name}
                          </div>
                          <div className="text-label-sm text-light-on-surface-variant">
                            Owner: {biz.ownerName} · {biz.location}
                          </div>
                        </td>
                        <td className="py-md px-lg">{biz.category}</td>
                        <td className="py-md px-lg">
                          <span
                            className={`px-sm py-xs rounded-full font-label text-label-sm ${
                              biz.evidenceStatus.includes('Verified')
                                ? 'bg-light-secondary-container text-light-on-secondary-container'
                                : 'bg-light-surface-variant text-light-on-surface-variant'
                            }`}
                          >
                            {biz.evidenceStatus}
                          </span>
                        </td>
                        <td className="py-md px-lg font-mono text-mono-md tabular-nums">
                          {biz.submittedAt}
                        </td>
                        <td className="py-md px-lg text-right">
                          <div className="inline-flex items-center gap-xs">
                            <button
                              type="button"
                              onClick={() => openDecisionModal(biz, 'info_requested')}
                              className="px-md py-xs rounded-full border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
                            >
                              Request Info
                            </button>
                            <button
                              type="button"
                              onClick={() => openDecisionModal(biz, 'rejected')}
                              className="px-md py-xs rounded-full border border-light-error/40 font-label text-label-sm text-light-error hover:bg-light-error-container/30 whitespace-nowrap"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => openDecisionModal(biz, 'approved')}
                              className="px-md py-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap"
                            >
                              Approve
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Verified Businesses Moderation */}
        {viewMode === 'businesses' && (
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Marketplace Sellers ({verifiedBusinesses.length})
              </h2>
              <span className="font-label text-label-md text-light-on-surface-variant">
                Suspension &amp; Reactivation Controls
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface-variant">
                    <th className="py-md px-lg">Business</th>
                    <th className="py-md px-lg">Category</th>
                    <th className="py-md px-lg">Status</th>
                    <th className="py-md px-lg text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container font-body text-body-md">
                  {verifiedBusinesses.map((biz) => (
                    <tr key={biz.id}>
                      <td className="py-md px-lg">
                        <div className="font-headline text-title-md text-light-on-surface">
                          {biz.name}
                        </div>
                        <div className="text-label-sm text-light-on-surface-variant">
                          Owner: {biz.ownerName} · {biz.address}
                        </div>
                      </td>
                      <td className="py-md px-lg">{biz.category}</td>
                      <td className="py-md px-lg">
                        <span
                          className={`px-sm py-xs rounded-full font-label text-label-sm ${
                            biz.status === 'approved'
                              ? 'bg-light-secondary-container text-light-on-secondary-container'
                              : 'bg-light-error-container text-light-on-error-container'
                          }`}
                        >
                          {biz.status === 'approved' ? 'Active Verified' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-md px-lg text-right">
                        {biz.status === 'approved' ? (
                          <button
                            type="button"
                            onClick={() => openDecisionModal(biz, 'suspended')}
                            className="px-md py-xs rounded-full border border-light-error text-light-error font-label text-label-sm hover:bg-light-error-container/30"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openDecisionModal(biz, 'approved')}
                            className="px-md py-xs rounded-full bg-light-secondary text-light-on-secondary font-label text-label-sm"
                          >
                            Reactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Recent / Full Audit Log */}
        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              {viewMode === 'audit' ? 'Complete Audit Log' : 'Recent Audit Events'}
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              Immutable Trail ({filteredAudit.length})
            </span>
          </div>
          <div className="divide-y divide-light-surface-container font-body text-body-md">
            {(viewMode === 'audit' ? filteredAudit : filteredAudit.slice(0, 6)).map((ev) => (
              <div
                key={ev.id}
                className="px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-sm"
              >
                <div>
                  <span className="font-label text-label-md text-light-on-surface">{ev.actor}</span>
                  <span className="text-light-on-surface-variant"> {ev.action} </span>
                  <span className="font-label text-label-md text-light-secondary">
                    {ev.targetName}
                  </span>
                  <span className="text-light-on-surface-variant"> — Reason: {ev.reason}</span>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums shrink-0">
                  {ev.timestamp}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={`Confirm Action: ${decisionTarget?.decision.replace('_', ' ') || ''}`}
        subtitle={`Target business: ${decisionTarget?.biz.name || ''}`}
      >
        <form onSubmit={submitDecision} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Audit Reason (Required)
            </span>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setDecisionTarget(null)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Confirm &amp; Record Audit
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
