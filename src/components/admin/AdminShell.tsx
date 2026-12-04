import React, { useState } from 'react';
import type { Business, SupportCase, UserSession } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';

export type AdminTab =
  | 'applications'
  | 'businesses'
  | 'orders'
  | 'payments'
  | 'complaints'
  | 'audit';

interface AdminShellProps {
  session: UserSession;
  users: UserSession[];
  isAuthenticated: boolean;
  businesses: Business[];
  supportCases: SupportCase[];
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onSwitchUser: (userId: string) => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  session,
  users,
  isAuthenticated,
  businesses,
  supportCases,
  activeTab,
  onSelectTab,
  onSwitchUser,
  onOpenLogin,
  onOpenRegister,
  onLogout,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const pendingCount = businesses.filter((b) => b.status === 'pending' || b.status === 'info_requested').length;
  const openCasesCount = supportCases.filter((c) => c.status !== 'Resolved').length;

  const navItems: {
    key: AdminTab;
    label: string;
    icon: string;
    badge?: number;
    badgeTone?: 'secondary' | 'variant';
  }[] = [
    {
      key: 'applications',
      label: 'Business Applications',
      icon: 'fact_check',
      badge: pendingCount,
      badgeTone: 'secondary',
    },
    { key: 'businesses', label: 'Verified Businesses', icon: 'storefront' },
    { key: 'orders', label: 'Orders & Exceptions', icon: 'receipt_long' },
    { key: 'payments', label: 'Payments & Refunds', icon: 'payments' },
    {
      key: 'complaints',
      label: 'Complaints',
      icon: 'support_agent',
      badge: openCasesCount,
      badgeTone: 'variant',
    },
    { key: 'audit', label: 'Audit Logs', icon: 'policy' },
  ];

  const SidebarContent = (
    <div className="flex flex-col justify-between h-full gap-xl">
      <div className="flex flex-col gap-xl">
        <div className="flex items-center gap-sm">
          <div className="w-9 h-9 rounded-full bg-light-secondary flex items-center justify-center text-light-on-secondary shrink-0">
            <MaterialIcon name="admin_panel_settings" className="text-[20px]" filled />
          </div>
          <div>
            <div className="font-headline text-title-md text-light-on-surface">SmartStock Ops</div>
            <div className="font-label text-label-sm text-light-on-surface-variant">
              Platform Admin
            </div>
          </div>
        </div>

        <nav aria-label="Admin console" className="flex flex-col gap-xs">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelectTab(item.key);
                  setMobileNavOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-md py-sm rounded-md font-label text-label-md transition-colors text-left ${
                  active
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container'
                }`}
              >
                <span className="flex items-center gap-sm">
                  <MaterialIcon name={item.icon} className="text-[18px]" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`px-sm py-xs rounded-full text-label-sm tabular-nums ${
                      item.badgeTone === 'secondary'
                        ? active
                          ? 'bg-light-secondary text-light-on-secondary'
                          : 'bg-light-surface-container-high text-light-on-surface'
                        : 'bg-light-surface-variant text-light-on-surface-variant'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-md">
        <div className="font-label text-label-sm text-light-on-surface-variant">
          All sensitive actions are recorded in the append-only audit log.
        </div>

        <div className="pt-sm border-t border-light-outline-variant flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-outline">Account</span>
          {!isAuthenticated ? (
            <div className="grid grid-cols-2 gap-xs">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenLogin();
                }}
                className="px-sm py-xs rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-secondary font-label text-label-sm text-center"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenRegister();
                }}
                className="px-sm py-xs rounded-md bg-light-secondary text-light-on-secondary font-label text-label-sm text-center"
              >
                Register
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onLogout();
              }}
              className="px-sm py-xs rounded-md border border-light-error/40 text-light-error hover:bg-light-error-container/30 font-label text-label-sm text-center"
            >
              Log out ({session.name})
            </button>
          )}
        </div>

        <div className="pt-sm border-t border-light-outline-variant flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-outline">Switch Workspace</span>
          <div className="flex flex-wrap gap-xs">
            {users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onSwitchUser(u.id)}
                className={`px-sm py-xs rounded-md font-label text-label-sm transition-colors ${
                  u.id === session.id
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-secondary'
                }`}
              >
                {u.role === 'customer'
                  ? 'Customer'
                  : u.role === 'business_owner'
                    ? 'Owner'
                    : u.role === 'business_staff'
                      ? 'Staff'
                      : 'Admin'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-light-surface text-light-on-surface">
      <div className="md:hidden flex items-center justify-between px-lg py-md bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="flex items-center gap-sm">
          <div className="w-8 h-8 rounded-full bg-light-secondary flex items-center justify-center text-light-on-secondary">
            <MaterialIcon name="admin_panel_settings" className="text-[18px]" filled />
          </div>
          <span className="font-headline text-title-md text-light-on-surface">SmartStock Ops</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="px-md py-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md"
        >
          Menu
        </button>
      </div>

      {mobileNavOpen && (
        <div className="md:hidden p-lg bg-light-surface-container-low border-b border-light-outline-variant">
          {SidebarContent}
        </div>
      )}

      <aside className="hidden md:flex w-64 shrink-0 bg-light-surface-container-low border-r border-light-outline-variant p-lg flex-col min-h-screen">
        {SidebarContent}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
};
