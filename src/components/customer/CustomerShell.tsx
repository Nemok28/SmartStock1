import React, { useState } from 'react';
import type { FulfillmentMethod, NotificationItem, UserSession } from '../../types.ts';
import { MaterialIcon } from '../MaterialIcon.tsx';

export type CustomerRoute = 'discover' | 'seller' | 'product' | 'orders' | 'account';

interface CustomerShellProps {
  session: UserSession;
  users: UserSession[];
  activeRoute: CustomerRoute;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  fulfillment: FulfillmentMethod;
  onFulfillmentChange: (m: FulfillmentMethod) => void;
  locationLabel: string;
  onOpenLocationModal: () => void;
  onNavigate: (route: CustomerRoute) => void;
  onSwitchUser: (userId: string) => void;
  onOpenApplyModal: () => void;
  notifications: NotificationItem[];
  onMarkNotificationsRead: () => void;
  activeOrderCount: number;
  children: React.ReactNode;
}

export const CustomerShell: React.FC<CustomerShellProps> = ({
  session,
  users,
  activeRoute,
  searchQuery,
  onSearchChange,
  fulfillment,
  onFulfillmentChange,
  locationLabel,
  onOpenLocationModal,
  onNavigate,
  onSwitchUser,
  onOpenApplyModal,
  notifications,
  onMarkNotificationsRead,
  activeOrderCount,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-20 md:pb-0">
      <header className="sticky top-0 z-30 bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-[1280px] mx-auto px-lg md:px-xl py-md flex items-center justify-between gap-md md:gap-lg">
          <div className="flex items-center gap-md md:gap-lg min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="flex items-center gap-sm text-left whitespace-nowrap shrink-0"
            >
              <div className="w-9 h-9 rounded-full bg-light-primary flex items-center justify-center text-light-on-primary">
                <MaterialIcon name="inventory_2" className="text-[20px]" filled />
              </div>
              <span className="font-headline text-title-lg text-light-on-surface">SmartStock</span>
            </button>

            <button
              type="button"
              onClick={onOpenLocationModal}
              className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="location_on" className="text-[16px] text-light-primary" />
              <span className="font-label text-label-md">{locationLabel}</span>
              <MaterialIcon name="expand_more" className="text-[16px]" />
            </button>
          </div>

          {activeRoute === 'discover' && (
            <form
              role="search"
              onSubmit={(e) => e.preventDefault()}
              className="hidden md:flex items-center gap-sm flex-1 max-w-md px-lg py-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary focus-within:ring-1 focus-within:ring-light-primary"
            >
              <MaterialIcon name="search" className="text-[20px] text-light-on-surface-variant" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search local sellers and products"
                placeholder="Search sourdough, pantry jars, gift hampers..."
                className="w-full bg-transparent border-0 p-0 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="text-light-outline hover:text-light-on-surface"
                >
                  <MaterialIcon name="close" className="text-[16px]" />
                </button>
              )}
            </form>
          )}

          <nav aria-label="Customer links" className="flex items-center gap-sm md:gap-md shrink-0">
            <div
              className="hidden sm:inline-flex items-center p-xs rounded-full bg-light-surface-container border border-light-outline-variant"
              role="group"
              aria-label="Fulfillment method"
            >
              <button
                type="button"
                onClick={() => onFulfillmentChange('pickup')}
                aria-pressed={fulfillment === 'pickup'}
                className={`px-md py-xs rounded-full font-label text-label-md transition-colors whitespace-nowrap ${
                  fulfillment === 'pickup'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Pickup
              </button>
              <button
                type="button"
                onClick={() => onFulfillmentChange('delivery')}
                aria-pressed={fulfillment === 'delivery'}
                className={`px-md py-xs rounded-full font-label text-label-md transition-colors whitespace-nowrap ${
                  fulfillment === 'delivery'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Delivery
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`hidden md:inline-flex items-center gap-xs px-md py-sm rounded-full font-label text-label-md whitespace-nowrap transition-colors ${
                activeRoute === 'orders'
                  ? 'bg-light-surface-variant text-light-on-surface'
                  : 'text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <MaterialIcon name="receipt_long" className="text-[18px]" />
              <span>My Orders</span>
              {activeOrderCount > 0 && (
                <span className="font-mono text-label-sm text-light-primary tabular-nums">
                  ({activeOrderCount})
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label="Account and workspace switcher"
                className="inline-flex items-center gap-xs pl-xs pr-sm py-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span className="w-7 h-7 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center text-label-md">
                  {session.initials}
                </span>
                <span className="hidden sm:inline">Workspace</span>
                <MaterialIcon name="expand_more" className="text-[16px]" />
                {unreadCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-light-primary" aria-hidden="true" />
                )}
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-sm w-72 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-md flex flex-col gap-sm z-50">
                  <div className="px-sm py-xs border-b border-light-surface-container">
                    <div className="font-headline text-title-md text-light-on-surface">
                      {session.name}
                    </div>
                    <div className="font-body text-label-sm text-light-on-surface-variant">
                      {session.email}
                    </div>
                  </div>

                  <div className="flex flex-col gap-xs">
                    <span className="px-sm font-label text-label-sm text-light-outline">
                      Switch Role / Portal
                    </span>
                    {users.map((u) => {
                      const active = u.id === session.id;
                      const roleLabel =
                        u.role === 'customer'
                          ? 'Customer Marketplace'
                          : u.role === 'business_owner'
                            ? 'Business Owner · Hearth & Crumb'
                            : u.role === 'business_staff'
                              ? 'Business Staff · Prep Only'
                              : 'Platform Admin · Oversight';
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSwitchUser(u.id);
                          }}
                          className={`flex items-center justify-between px-sm py-sm rounded-md text-left transition-colors ${
                            active
                              ? 'bg-light-surface-variant text-light-on-surface'
                              : 'hover:bg-light-surface-container-low text-light-on-surface-variant'
                          }`}
                        >
                          <div>
                            <div className="font-label text-label-md text-light-on-surface">
                              {u.name}
                            </div>
                            <div className="font-body text-label-sm text-light-on-surface-variant">
                              {roleLabel}
                            </div>
                          </div>
                          {active && (
                            <MaterialIcon name="check" className="text-[18px] text-light-primary" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-xs border-t border-light-surface-container flex flex-col gap-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onMarkNotificationsRead();
                        onNavigate('account');
                      }}
                      className="flex items-center justify-between px-sm py-xs rounded-md hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
                    >
                      <span className="flex items-center gap-xs">
                        <MaterialIcon name="notifications" className="text-[18px]" />
                        Notifications &amp; Account
                      </span>
                      {unreadCount > 0 && (
                        <span className="font-mono text-label-sm text-light-primary tabular-nums">
                          {unreadCount} new
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenApplyModal();
                      }}
                      className="flex items-center gap-xs px-sm py-xs rounded-md hover:bg-light-surface-container-low font-label text-label-md text-light-primary"
                    >
                      <MaterialIcon name="storefront" className="text-[18px]" />
                      Apply as a Local Seller
                    </button>
                  </div>
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Mobile Searchbar when on Discover */}
        {activeRoute === 'discover' && (
          <div className="md:hidden px-lg pb-md">
            <form
              role="search"
              onSubmit={(e) => e.preventDefault()}
              className="flex items-center gap-sm w-full px-lg py-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary"
            >
              <MaterialIcon name="search" className="text-[20px] text-light-on-surface-variant" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search local sellers and products"
                placeholder="Search sourdough, meal kits, gifts..."
                className="w-full bg-transparent border-0 p-0 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
              />
            </form>
          </div>
        )}
      </header>

      <div className="flex-1 flex flex-col">{children}</div>

      <footer className="hidden md:block border-t border-light-outline-variant bg-light-surface-container-low mt-2xl">
        <div className="max-w-[1280px] mx-auto px-xl py-lg flex flex-wrap items-center justify-between gap-md text-label-md text-light-on-surface-variant">
          <div className="flex items-center gap-md">
            <span className="font-headline text-light-on-surface">SmartStock</span>
            <span aria-hidden="true">·</span>
            <span>Demand-connected local marketplace</span>
          </div>
          <div className="flex items-center gap-lg">
            <button
              type="button"
              onClick={onOpenApplyModal}
              className="text-light-primary hover:underline font-label"
            >
              Register a Local Business
            </button>
            <button
              type="button"
              onClick={() => onSwitchUser('usr_biz_1')}
              className="hover:text-light-on-surface font-label"
            >
              Business Portal
            </button>
            <button
              type="button"
              onClick={() => onSwitchUser('usr_adm_1')}
              className="hover:text-light-on-surface font-label"
            >
              Admin Console
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar matching Stitch Marketplace_Home.html */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-light-surface-container-lowest border-t border-light-outline-variant px-md py-sm"
      >
        <ul className="grid grid-cols-4 items-center gap-xs">
          <li>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className={`w-full flex flex-col items-center justify-center gap-xs py-xs rounded-md ${
                activeRoute === 'discover' ? 'text-light-primary' : 'text-light-on-surface-variant'
              }`}
            >
              <MaterialIcon name="explore" className="text-[22px]" filled={activeRoute === 'discover'} />
              <span className="font-label text-label-sm">Discover</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onNavigate('seller')}
              className={`w-full flex flex-col items-center justify-center gap-xs py-xs rounded-md ${
                activeRoute === 'seller' ? 'text-light-primary' : 'text-light-on-surface-variant'
              }`}
            >
              <MaterialIcon name="storefront" className="text-[22px]" filled={activeRoute === 'seller'} />
              <span className="font-label text-label-sm">Sellers</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className={`w-full flex flex-col items-center justify-center gap-xs py-xs rounded-md ${
                activeRoute === 'orders' ? 'text-light-primary' : 'text-light-on-surface-variant'
              }`}
            >
              <MaterialIcon name="receipt_long" className="text-[22px]" filled={activeRoute === 'orders'} />
              <span className="font-label text-label-sm">My Orders</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className={`w-full flex flex-col items-center justify-center gap-xs py-xs rounded-md ${
                activeRoute === 'account' ? 'text-light-primary' : 'text-light-on-surface-variant'
              }`}
            >
              <MaterialIcon name="person" className="text-[22px]" filled={activeRoute === 'account'} />
              <span className="font-label text-label-sm">Account</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
};
