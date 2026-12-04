import React from 'react';
import type { CustomEnquiry, NotificationItem, UserSession } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';

interface CustomerAccountViewProps {
  session: UserSession;
  users: UserSession[];
  isAuthenticated: boolean;
  notifications: NotificationItem[];
  enquiries: CustomEnquiry[];
  onSwitchUser: (userId: string) => void;
  onOpenApplyModal: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  onMarkRead: () => void;
}

export const CustomerAccountView: React.FC<CustomerAccountViewProps> = ({
  session,
  users,
  isAuthenticated,
  notifications,
  enquiries,
  onSwitchUser,
  onOpenApplyModal,
  onOpenLogin,
  onOpenRegister,
  onLogout,
  onMarkRead,
}) => {
  return (
    <main className="flex-1 max-w-[1280px] w-full mx-auto px-md sm:px-lg md:px-xl py-lg sm:py-xl flex flex-col gap-xl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-md pb-lg border-b border-light-outline-variant">
        <div>
          <h1 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface">
            Account &amp; Notifications
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage order updates, sign in or register an account, or switch workspace portals
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          {!isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-lg py-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-md"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={onOpenRegister}
                className="px-lg py-sm rounded-full bg-light-secondary text-light-on-secondary hover:opacity-90 font-label text-label-md"
              >
                Register
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              className="px-lg py-sm rounded-full border border-light-error/40 text-light-error hover:bg-light-error-container/30 font-label text-label-md"
            >
              Log out
            </button>
          )}
          <button
            type="button"
            onClick={onOpenApplyModal}
            className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
          >
            Apply as a Local Seller
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        {/* Notifications & Enquiries */}
        <div className="lg:col-span-7 flex flex-col gap-lg">
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Transactional Notifications ({notifications.length})
              </h2>
              <button
                type="button"
                onClick={onMarkRead}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Mark all read
              </button>
            </div>
            {notifications.length === 0 ? (
              <div className="p-xl text-center text-body-md text-light-on-surface-variant">
                No notifications yet. Order status updates and seller messages appear here.
              </div>
            ) : (
              <div className="divide-y divide-light-surface-container">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-lg flex flex-col sm:flex-row sm:items-start justify-between gap-sm sm:gap-md ${
                      !n.read ? 'bg-light-surface-variant/30' : ''
                    }`}
                  >
                    <div>
                      <div className="font-headline text-title-md text-light-on-surface">
                        {n.title}
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant mt-xs">
                        {n.message}
                      </p>
                    </div>
                    <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                      {n.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Custom Quote Enquiries ({enquiries.length})
              </h2>
            </div>
            {enquiries.length === 0 ? (
              <div className="p-xl text-center text-body-md text-light-on-surface-variant">
                No custom quote requests submitted yet. Use “Request Quote” on a maker profile to enquire.
              </div>
            ) : (
              <div className="divide-y divide-light-surface-container">
                {enquiries.map((e) => (
                  <div key={e.id} className="p-lg flex flex-col sm:flex-row sm:items-start justify-between gap-sm sm:gap-md">
                    <div>
                      <div className="flex items-center gap-sm">
                        <span className="font-mono text-mono-md tabular-nums">#{e.id}</span>
                        <span className="px-sm py-xs rounded-full bg-light-surface-variant text-light-on-surface-variant font-label text-label-sm">
                          {e.status}
                        </span>
                      </div>
                      <div className="font-headline text-title-md text-light-on-surface mt-xs">
                        {e.businessName} · {e.productTitle} ({e.quantity})
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Target: {e.targetDate} · {e.notes}
                      </p>
                    </div>
                    <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                      {e.createdAt}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Role & Portal Switcher */}
        <aside className="lg:col-span-5 p-lg sm:p-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-md">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Switch Workspace Portal
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Preview SmartStock from each role perspective with real role-based permissions and tenant isolation.
          </p>
          <div className="flex flex-col gap-sm">
            {users.map((u) => {
              const active = u.id === session.id;
              const desc =
                u.role === 'customer'
                  ? 'Discover verified sellers, configure pre-orders, track orders.'
                  : u.role === 'business_owner'
                    ? 'Full seller workspace: prep queue, product editor, inventory, reports.'
                    : u.role === 'business_staff'
                      ? 'Restricted staff permissions: prep queue & stock movements only.'
                      : 'Platform oversight: business verification, support cases, audit trail.';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSwitchUser(u.id)}
                  className={`p-md rounded-md border text-left transition-colors flex items-start justify-between gap-md ${
                    active
                      ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  <div>
                    <div className="font-headline text-title-md text-light-on-surface">
                      {u.name}
                    </div>
                    <div className="font-body text-body-md text-light-on-surface-variant mt-xs">
                      {desc}
                    </div>
                  </div>
                  <MaterialIcon
                    name={active ? 'check_circle' : 'arrow_forward'}
                    className="text-[20px] shrink-0 mt-xs"
                  />
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </main>
  );
};
