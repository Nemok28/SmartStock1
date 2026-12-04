import React, { useState } from 'react';
import type { Business, InventoryItem, Order, UserSession } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';

export type BusinessTab =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'movements'
  | 'reports';

interface BusinessShellProps {
  session: UserSession;
  users: UserSession[];
  isAuthenticated: boolean;
  business?: Business;
  orders: Order[];
  inventory: InventoryItem[];
  activeTab: BusinessTab;
  onSelectTab: (tab: BusinessTab) => void;
  onSwitchUser: (userId: string) => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const BusinessShell: React.FC<BusinessShellProps> = ({
  session,
  users,
  isAuthenticated,
  business,
  orders,
  inventory,
  activeTab,
  onSelectTab,
  onSwitchUser,
  onOpenLogin,
  onOpenRegister,
  onLogout,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const pendingOrdersCount = orders.filter((o) => o.orderStatus === 'submitted').length;
  const lowStockCount = inventory.filter((i) => i.onHand <= i.threshold).length;
  const roleLabel = session.role === 'business_staff' ? 'Staff' : 'Owner';

  const navItems: {
    key: BusinessTab;
    label: string;
    icon: string;
    badge?: number;
    badgeTone?: 'primary' | 'error';
  }[] = [
    { key: 'dashboard', label: 'Dashboard & Prep', icon: 'dashboard' },
    {
      key: 'orders',
      label: 'Orders',
      icon: 'receipt_long',
      badge: pendingOrdersCount,
      badgeTone: 'primary',
    },
    { key: 'products', label: 'Products & Capacity', icon: 'bakery_dining' },
    {
      key: 'inventory',
      label: 'Raw Materials',
      icon: 'inventory',
      badge: lowStockCount,
      badgeTone: 'error',
    },
    { key: 'movements', label: 'Stock Movements', icon: 'history' },
    { key: 'reports', label: 'Sales & Wastage', icon: 'bar_chart' },
  ];

  const SidebarContent = (
    <div className="flex flex-col justify-between h-full gap-xl">
      <div className="flex flex-col gap-xl">
        <div className="flex items-center gap-sm">
          <div className="w-9 h-9 rounded-full bg-light-primary flex items-center justify-center text-light-on-primary shrink-0">
            <MaterialIcon name="storefront" className="text-[20px]" filled />
          </div>
          <div className="min-w-0">
            <div className="font-headline text-title-md text-light-on-surface truncate">
              {business?.name || 'Hearth & Crumb'}
            </div>
            <div className="font-label text-label-sm text-light-secondary">
              Verified Seller · {roleLabel}
            </div>
          </div>
        </div>

        <nav aria-label="Business workspace" className="flex flex-col gap-xs">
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
                    ? 'bg-light-surface-variant text-light-on-surface'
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
                      item.badgeTone === 'error'
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-light-primary text-light-on-primary'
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
        <div className="p-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-xs">
          <span className="font-label text-label-md text-light-on-surface">Sat, Dec 5 Cut-off</span>
          <span className="font-mono text-mono-md text-light-primary tabular-nums">
            Fri 18:00 (22h left)
          </span>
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
                className="px-sm py-xs rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary font-label text-label-sm text-center"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenRegister();
                }}
                className="px-sm py-xs rounded-md bg-light-primary text-light-on-primary font-label text-label-sm text-center"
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
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary'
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
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between px-lg py-md bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="flex items-center gap-sm">
          <div className="w-8 h-8 rounded-full bg-light-primary flex items-center justify-center text-light-on-primary">
            <MaterialIcon name="storefront" className="text-[18px]" filled />
          </div>
          <span className="font-headline text-title-md text-light-on-surface">
            {business?.name || 'Hearth & Crumb'}
          </span>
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

      {/* Persistent Desktop Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 bg-light-surface-container-low border-r border-light-outline-variant p-lg flex-col min-h-screen">
        {SidebarContent}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
};
