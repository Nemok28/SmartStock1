import React, { useCallback, useEffect, useState } from 'react';
import {
  api,
  getStoredAuthToken,
  setStoredAuthToken,
  type BootstrapPayload,
} from './api.ts';
import type { Business, FulfillmentMethod, UserSession } from './types.ts';
import { LoginModal, RegisterModal } from './components/AuthModals.tsx';
import { Modal } from './components/Modal.tsx';
import { CustomerShell, type CustomerRoute } from './components/customer/CustomerShell.tsx';
import { MarketplaceView } from './components/customer/MarketplaceView.tsx';
import { SellerProfileView } from './components/customer/SellerProfileView.tsx';
import { ProductDetailView } from './components/customer/ProductDetailView.tsx';
import { CustomerOrdersView } from './components/customer/CustomerOrdersView.tsx';
import { CustomerAccountView } from './components/customer/CustomerAccountView.tsx';
import { BusinessShell, type BusinessTab } from './components/business/BusinessShell.tsx';
import { BusinessOperationsView } from './components/business/BusinessOperationsView.tsx';
import { BusinessProductEditorView } from './components/business/BusinessProductEditorView.tsx';
import { BusinessInventoryView } from './components/business/BusinessInventoryView.tsx';
import { BusinessReportsView } from './components/business/BusinessReportsView.tsx';
import { AdminShell, type AdminTab } from './components/admin/AdminShell.tsx';
import { AdminVerificationView } from './components/admin/AdminVerificationView.tsx';
import { AdminSupportOrdersView } from './components/admin/AdminSupportOrdersView.tsx';

export default function App() {
  const [activeUserId, setActiveUserId] = useState<string>('usr_cust_1');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(getStoredAuthToken())
  );
  const [loginOpen, setLoginOpen] = useState<boolean>(false);
  const [registerOpen, setRegisterOpen] = useState<boolean>(false);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation state per portal
  const [customerRoute, setCustomerRoute] = useState<CustomerRoute>('discover');
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('biz_hearth');
  const [selectedProductId, setSelectedProductId] = useState<string>('prod_rye_loaf');
  const [businessTab, setBusinessTab] = useState<BusinessTab>('dashboard');
  const [adminTab, setAdminTab] = useState<AdminTab>('applications');

  // Marketplace filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('pickup');
  const [locationLabel, setLocationLabel] = useState('Cedar Park · 5 km');
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  // Custom Quote Enquiry Modal
  const [quoteBusiness, setQuoteBusiness] = useState<Business | null>(null);
  const [quoteProductTitle, setQuoteProductTitle] = useState('Custom Gift Hamper');
  const [quoteDate, setQuoteDate] = useState('Sun, Dec 6');
  const [quoteQty, setQuoteQty] = useState('4');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteConfirmation, setQuoteConfirmation] = useState<string | null>(null);

  // Business Onboarding Application Modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyName, setApplyName] = useState('');
  const [applyCategory, setApplyCategory] = useState('Bakery & Pastry');
  const [applySpecialty, setApplySpecialty] = useState('');
  const [applyLocation, setApplyLocation] = useState('Cedar Park');
  const [applyAddress, setApplyAddress] = useState('');
  const [applyOwner, setApplyOwner] = useState('');
  const [applyBanner, setApplyBanner] = useState<string | null>(null);

  const loadData = useCallback(async (userId: string) => {
    setLoadError(null);
    try {
      const res = await api.bootstrap(userId);
      setData(res);
      setActiveUserId(res.session.id);
    } catch (err: unknown) {
      if (getStoredAuthToken()) {
        setStoredAuthToken(null);
        setIsAuthenticated(false);
        try {
          const fallback = await api.bootstrap('usr_cust_1');
          setData(fallback);
          setActiveUserId(fallback.session.id);
          return;
        } catch {
          // Fall through to normal error display
        }
      }
      setLoadError(err instanceof Error ? err.message : 'Unable to reach SmartStock API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(activeUserId);
  }, [activeUserId, loadData]);

  const setPortalRouteForRole = (role: UserSession['role']) => {
    if (role === 'customer') {
      setCustomerRoute('discover');
    } else if (role === 'business_owner' || role === 'business_staff') {
      setBusinessTab('dashboard');
    } else if (role === 'admin') {
      setAdminTab('applications');
    }
  };

  const handleSwitchUser = async (userId: string) => {
    setStoredAuthToken(null);
    setIsAuthenticated(false);
    setActiveUserId(userId);
    setLoading(true);
    if (userId === 'usr_cust_1') {
      setCustomerRoute('discover');
    } else if (userId === 'usr_biz_1' || userId === 'usr_staff_1') {
      setBusinessTab('dashboard');
    } else if (userId === 'usr_adm_1') {
      setAdminTab('applications');
    }
  };

  const handleAuthSuccess = async (token: string, user: UserSession) => {
    setStoredAuthToken(token);
    setIsAuthenticated(true);
    setPortalRouteForRole(user.role);
    setActiveUserId(user.id);
    await loadData(user.id);
  };

  const handleLogout = () => {
    setStoredAuthToken(null);
    setIsAuthenticated(false);
    setCustomerRoute('discover');
    setActiveUserId('usr_cust_1');
    setLoading(true);
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-xl">
        <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-xl flex flex-col gap-md">
          <div className="h-6 w-40 rounded bg-light-surface-container animate-pulse" />
          <div className="h-4 w-full rounded bg-light-surface-container animate-pulse" />
          <div className="h-24 w-full rounded bg-light-surface-container animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-xl">
        <div className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-xl flex flex-col gap-md text-center">
          <h1 className="font-headline text-title-lg text-light-on-surface">
            Connection Interrupted
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {loadError || 'Unable to load workspace data.'}
          </p>
          <button
            type="button"
            onClick={() => loadData(activeUserId)}
            className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md self-center"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const { session, users, businesses, products, orders, inventory, movements, supportCases, auditEvents, notifications, enquiries } =
    data;

  const submitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteBusiness) return;
    const res = await api.submitEnquiry(activeUserId, {
      businessId: quoteBusiness.id,
      productTitle: quoteProductTitle,
      targetDate: quoteDate,
      quantity: Number(quoteQty),
      notes: quoteNotes,
    });
    await loadData(activeUserId);
    setQuoteBusiness(null);
    setQuoteNotes('');
    setQuoteConfirmation(
      `Custom enquiry #${res.enquiry.id} sent to ${quoteBusiness.name}. Track replies in Account.`
    );
  };

  const submitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.submitBusinessApplication(activeUserId, {
      name: applyName,
      category: applyCategory,
      specialty: applySpecialty || applyCategory,
      location: applyLocation,
      address: applyAddress,
      ownerName: applyOwner || session.name,
      evidenceStatus: 'Permit & ID Uploaded',
    });
    await loadData(activeUserId);
    setApplyOpen(false);
    setApplyName('');
    setApplySpecialty('');
    setApplyAddress('');
    setApplyBanner(
      `Application for "${res.business.name}" submitted for admin verification. Switch to Platform Admin to review and approve it.`
    );
  };

  // Render Business Portal
  if (session.role === 'business_owner' || session.role === 'business_staff') {
    const ownBusiness = businesses.find((b) => b.id === session.businessId);
    const ownProducts = products.filter((p) => p.businessId === session.businessId);
    const ownOrders = orders.filter((o) => o.businessId === session.businessId);

    return (
      <>
        <BusinessShell
          session={session}
          users={users}
          isAuthenticated={isAuthenticated}
          business={ownBusiness}
          orders={ownOrders}
          inventory={inventory}
          activeTab={businessTab}
          onSelectTab={setBusinessTab}
          onSwitchUser={handleSwitchUser}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenRegister={() => setRegisterOpen(true)}
          onLogout={handleLogout}
        >
          {(businessTab === 'dashboard' || businessTab === 'orders') && (
            <BusinessOperationsView
              orders={ownOrders}
              products={ownProducts}
              inventory={inventory}
              mode={businessTab}
              onTransitionOrder={async (orderId, payload) => {
                await api.transitionBusinessOrder(activeUserId, orderId, payload);
                await loadData(activeUserId);
              }}
              onRecordMovement={async (itemId, payload) => {
                await api.recordStockMovement(activeUserId, itemId, payload);
                await loadData(activeUserId);
              }}
              onOpenInventory={() => setBusinessTab('inventory')}
            />
          )}

          {businessTab === 'products' && (
            <BusinessProductEditorView
              products={ownProducts}
              userRole={session.role}
              onUpdateProduct={async (productId, patch) => {
                await api.updateProduct(activeUserId, productId, patch);
                await loadData(activeUserId);
              }}
              onCreateProduct={async (payload) => {
                const res = await api.createProduct(activeUserId, payload);
                await loadData(activeUserId);
                return res.product;
              }}
            />
          )}

          {(businessTab === 'inventory' || businessTab === 'movements') && (
            <BusinessInventoryView
              inventory={inventory}
              movements={movements}
              focusTab={businessTab}
              onCreateItem={async (payload) => {
                await api.createInventoryItem(activeUserId, payload);
                await loadData(activeUserId);
              }}
              onRecordMovement={async (itemId, payload) => {
                await api.recordStockMovement(activeUserId, itemId, payload);
                await loadData(activeUserId);
              }}
            />
          )}

          {businessTab === 'reports' && (
            <BusinessReportsView orders={ownOrders} products={ownProducts} movements={movements} />
          )}
        </BusinessShell>
        <LoginModal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          onSuccess={handleAuthSuccess}
          onSwitchToRegister={() => setRegisterOpen(true)}
        />
        <RegisterModal
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          onSuccess={handleAuthSuccess}
          onSwitchToLogin={() => setLoginOpen(true)}
        />
      </>
    );
  }

  // Render Platform Admin Console
  if (session.role === 'admin') {
    return (
      <>
        <AdminShell
          session={session}
          users={users}
          isAuthenticated={isAuthenticated}
          businesses={businesses}
          supportCases={supportCases}
          activeTab={adminTab}
          onSelectTab={setAdminTab}
          onSwitchUser={handleSwitchUser}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenRegister={() => setRegisterOpen(true)}
          onLogout={handleLogout}
        >
          {(adminTab === 'applications' || adminTab === 'businesses' || adminTab === 'audit') && (
            <AdminVerificationView
              businesses={businesses}
              supportCases={supportCases}
              auditEvents={auditEvents}
              viewMode={adminTab}
              onBusinessDecision={async (businessId, payload) => {
                await api.adminBusinessDecision(activeUserId, businessId, payload);
                await loadData(activeUserId);
              }}
            />
          )}

          {(adminTab === 'orders' || adminTab === 'payments' || adminTab === 'complaints') && (
            <AdminSupportOrdersView
              supportCases={supportCases}
              orders={orders}
              viewMode={adminTab}
              onResolveCase={async (caseId, payload) => {
                await api.adminResolveSupportCase(activeUserId, caseId, payload);
                await loadData(activeUserId);
              }}
            />
          )}
        </AdminShell>
        <LoginModal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          onSuccess={handleAuthSuccess}
          onSwitchToRegister={() => setRegisterOpen(true)}
        />
        <RegisterModal
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          onSuccess={handleAuthSuccess}
          onSwitchToLogin={() => setLoginOpen(true)}
        />
      </>
    );
  }

  // Render Customer Marketplace Portal
  const activeBusiness =
    businesses.find((b) => b.id === selectedBusinessId) ||
    businesses.find((b) => b.status === 'approved') ||
    businesses[0];

  const activeProduct =
    products.find((p) => p.id === selectedProductId) || products[0];
  const activeProductBusiness =
    businesses.find((b) => b.id === activeProduct?.businessId) || activeBusiness;

  const activeOrderCount = orders.filter((o) =>
    ['submitted', 'accepted', 'change_requested', 'preparing', 'ready'].includes(o.orderStatus)
  ).length;

  return (
    <>
      <CustomerShell
        session={session}
        users={users}
        isAuthenticated={isAuthenticated}
        activeRoute={customerRoute}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        fulfillment={fulfillment}
        onFulfillmentChange={setFulfillment}
        locationLabel={locationLabel}
        onOpenLocationModal={() => setLocationModalOpen(true)}
        onNavigate={setCustomerRoute}
        onSwitchUser={handleSwitchUser}
        onOpenApplyModal={() => setApplyOpen(true)}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenRegister={() => setRegisterOpen(true)}
        onLogout={handleLogout}
        notifications={notifications}
        onMarkNotificationsRead={async () => {
          await api.markNotificationsRead(activeUserId);
          await loadData(activeUserId);
        }}
        activeOrderCount={activeOrderCount}
      >
      {quoteConfirmation && (
        <div className="max-w-[1280px] w-full mx-auto px-lg md:px-xl pt-md">
          <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md flex items-center justify-between">
            <span>{quoteConfirmation}</span>
            <button
              type="button"
              onClick={() => setQuoteConfirmation(null)}
              className="underline text-label-sm"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {applyBanner && (
        <div className="max-w-[1280px] w-full mx-auto px-lg md:px-xl pt-md">
          <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md flex flex-wrap items-center justify-between gap-sm">
            <span>{applyBanner}</span>
            <div className="flex items-center gap-md">
              <button
                type="button"
                onClick={() => {
                  setApplyBanner(null);
                  handleSwitchUser('usr_adm_1');
                }}
                className="px-md py-xs rounded-full bg-light-secondary text-light-on-secondary font-label text-label-sm"
              >
                Review in Admin
              </button>
              <button
                type="button"
                onClick={() => setApplyBanner(null)}
                className="underline text-label-sm"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {customerRoute === 'discover' && (
        <MarketplaceView
          businesses={businesses}
          products={products}
          searchQuery={searchQuery}
          fulfillment={fulfillment}
          onFulfillmentChange={setFulfillment}
          onSelectBusiness={(bizId) => {
            setSelectedBusinessId(bizId);
            setCustomerRoute('seller');
          }}
          onSelectProduct={(prodId) => {
            setSelectedProductId(prodId);
            setCustomerRoute('product');
          }}
          onRequestQuote={(biz) => {
            setQuoteBusiness(biz);
            setQuoteProductTitle(
              biz.id === 'biz_linen' ? 'Custom Gift Hamper' : `Custom Order from ${biz.name}`
            );
          }}
          onResetSearch={() => setSearchQuery('')}
        />
      )}

      {customerRoute === 'seller' && activeBusiness && (
        <SellerProfileView
          business={activeBusiness}
          allBusinesses={businesses}
          products={products}
          fulfillment={fulfillment}
          onFulfillmentChange={setFulfillment}
          onBack={() => setCustomerRoute('discover')}
          onSelectBusiness={(bizId) => setSelectedBusinessId(bizId)}
          onSelectProduct={(prodId) => {
            setSelectedProductId(prodId);
            setCustomerRoute('product');
          }}
          onRequestQuote={(biz) => {
            setQuoteBusiness(biz);
            setQuoteProductTitle(`Custom Order from ${biz.name}`);
          }}
        />
      )}

      {customerRoute === 'product' && activeProduct && activeProductBusiness && (
        <ProductDetailView
          product={activeProduct}
          business={activeProductBusiness}
          defaultFulfillment={fulfillment}
          onFulfillmentChange={setFulfillment}
          onBack={() => setCustomerRoute('discover')}
          onViewSeller={(bizId) => {
            setSelectedBusinessId(bizId);
            setCustomerRoute('seller');
          }}
          onViewOrders={() => setCustomerRoute('orders')}
          onSubmitOrder={async (payload) => {
            const res = await api.createOrder(activeUserId, payload);
            await loadData(activeUserId);
            return res.order;
          }}
        />
      )}

      {customerRoute === 'orders' && (
        <CustomerOrdersView
          orders={orders}
          onApproveChange={async (orderId) => {
            await api.approveOrderChange(activeUserId, orderId);
            await loadData(activeUserId);
          }}
          onCancelOrder={async (orderId, reason) => {
            await api.cancelOrder(activeUserId, orderId, reason);
            await loadData(activeUserId);
          }}
          onOpenSupportCase={async (payload) => {
            await api.openSupportCase(activeUserId, payload);
            await loadData(activeUserId);
          }}
          onExploreMarketplace={() => setCustomerRoute('discover')}
        />
      )}

      {customerRoute === 'account' && (
        <CustomerAccountView
          session={session}
          users={users}
          isAuthenticated={isAuthenticated}
          notifications={notifications}
          enquiries={enquiries}
          onSwitchUser={handleSwitchUser}
          onOpenApplyModal={() => setApplyOpen(true)}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenRegister={() => setRegisterOpen(true)}
          onLogout={handleLogout}
          onMarkRead={async () => {
            await api.markNotificationsRead(activeUserId);
            await loadData(activeUserId);
          }}
        />
      )}

      {/* Location Selector Modal */}
      <Modal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title="Select Local Area"
        subtitle="Filter nearby verified makers and pickup windows"
      >
        <div className="flex flex-col gap-sm">
          {['Cedar Park · 5 km', 'Northside · 10 km', 'All Local Areas · 15 km'].map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => {
                setLocationLabel(loc);
                setLocationModalOpen(false);
              }}
              className={`p-md rounded-md border text-left font-label text-label-md ${
                locationLabel === loc
                  ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                  : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {loc}
            </button>
          ))}
        </div>
      </Modal>

      {/* Custom Quote Enquiry Modal */}
      <Modal
        open={Boolean(quoteBusiness)}
        onClose={() => setQuoteBusiness(null)}
        title={`Request Custom Quote — ${quoteBusiness?.name || ''}`}
        subtitle="Enquiries are reviewed by the seller before conversion into a confirmed order"
      >
        <form onSubmit={submitQuote} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Item or Occasion
            </span>
            <input
              type="text"
              required
              value={quoteProductTitle}
              onChange={(e) => setQuoteProductTitle(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Target Date</span>
              <input
                type="text"
                required
                value={quoteDate}
                onChange={(e) => setQuoteDate(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Quantity</span>
              <input
                type="number"
                min="1"
                required
                value={quoteQty}
                onChange={(e) => setQuoteQty(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
              />
            </label>
          </div>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Custom Specifications
            </span>
            <textarea
              rows={3}
              required
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              placeholder="Color palette, dietary notes, gift card message..."
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setQuoteBusiness(null)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Send Enquiry
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply as Local Seller Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Register a Local Business"
        subtitle="Submit seller details for Platform Admin verification before publishing products"
      >
        <form onSubmit={submitApplication} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Business Name</span>
            <input
              type="text"
              required
              value={applyName}
              onChange={(e) => setApplyName(e.target.value)}
              placeholder="e.g., Meadowbrook Apiary"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Category</span>
              <input
                type="text"
                required
                value={applyCategory}
                onChange={(e) => setApplyCategory(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Area</span>
              <input
                type="text"
                required
                value={applyLocation}
                onChange={(e) => setApplyLocation(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              />
            </label>
          </div>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Products / Specialty
            </span>
            <input
              type="text"
              value={applySpecialty}
              onChange={(e) => setApplySpecialty(e.target.value)}
              placeholder="e.g., Raw wildflower honey & beeswax tapers"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Owner Name</span>
              <input
                type="text"
                required
                value={applyOwner}
                onChange={(e) => setApplyOwner(e.target.value)}
                placeholder="Full name"
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Pickup Address
              </span>
              <input
                type="text"
                value={applyAddress}
                onChange={(e) => setApplyAddress(e.target.value)}
                placeholder="Street & neighborhood"
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setApplyOpen(false)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Submit Application
            </button>
          </div>
        </form>
      </Modal>
    </CustomerShell>
    <LoginModal
      open={loginOpen}
      onClose={() => setLoginOpen(false)}
      onSuccess={handleAuthSuccess}
      onSwitchToRegister={() => setRegisterOpen(true)}
    />
    <RegisterModal
      open={registerOpen}
      onClose={() => setRegisterOpen(false)}
      onSuccess={handleAuthSuccess}
      onSwitchToLogin={() => setLoginOpen(true)}
    />
  </>
  );
}
