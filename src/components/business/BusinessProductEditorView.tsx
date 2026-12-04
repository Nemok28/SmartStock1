import React, { useEffect, useState } from 'react';
import type { OrderType, Product, UserRole } from '../../types.ts';
import { Modal } from '../Modal.tsx';

interface BusinessProductEditorViewProps {
  products: Product[];
  userRole: UserRole;
  onUpdateProduct: (productId: string, patch: Partial<Product>) => Promise<void>;
  onCreateProduct: (payload: Partial<Product>) => Promise<Product>;
}

const ORDER_TYPES: { key: OrderType; label: string }[] = [
  { key: 'pre-order', label: 'Pre-Order' },
  { key: 'ready-stock', label: 'Ready Stock' },
  { key: 'made-to-order', label: 'Made-to-Order' },
  { key: 'custom', label: 'Custom' },
];

export const BusinessProductEditorView: React.FC<BusinessProductEditorViewProps> = ({
  products,
  userRole,
  onUpdateProduct,
  onCreateProduct,
}) => {
  const isStaff = userRole === 'business_staff';
  const [selectedId, setSelectedId] = useState<string>(products[0]?.id || '');
  const selected = products.find((p) => p.id === selectedId) || products[0];

  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('pre-order');
  const [dailyCap, setDailyCap] = useState('20');
  const [maxQty, setMaxQty] = useState('2');
  const [leadTime, setLeadTime] = useState('24');
  const [cutoffRule, setCutoffRule] = useState('');
  const [fulfillmentText, setFulfillmentText] = useState('Pickup & Local Delivery');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('14.00');
  const [newType, setNewType] = useState<OrderType>('pre-order');
  const [newCap, setNewCap] = useState('15');

  useEffect(() => {
    if (!selected) return;
    setTitle(selected.title);
    setPrice(selected.price.toFixed(2));
    setOrderType(selected.orderType);
    setDailyCap(String(selected.dailyCapacityCap));
    setMaxQty(String(selected.maxQtyPerOrder));
    setLeadTime(String(selected.leadTimeHours));
    setCutoffRule(selected.cutoffRule);
    setFulfillmentText(
      selected.fulfillmentMethods.includes('delivery')
        ? 'Pickup & Local Delivery'
        : 'Pickup Only'
    );
    setSaveMessage(null);
    setErrorMessage(null);
  }, [selected?.id]);

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    setSaveMessage(null);
    setErrorMessage(null);
    try {
      await onUpdateProduct(selected.id, {
        title,
        price: Number(price),
        orderType,
        dailyCapacityCap: Number(dailyCap),
        maxQtyPerOrder: Number(maxQty),
        leadTimeHours: Number(leadTime),
        cutoffRule,
        fulfillmentMethods: fulfillmentText.toLowerCase().includes('delivery')
          ? ['pickup', 'delivery']
          : ['pickup'],
      });
      setSaveMessage(`Saved configuration for ${title}. Public availability updated.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePause = async () => {
    if (!selected) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const nextStatus = selected.status === 'published' ? 'paused' : 'published';
      await onUpdateProduct(selected.id, { status: nextStatus });
      setSaveMessage(
        nextStatus === 'paused'
          ? `${selected.title} is now paused and cannot receive new orders.`
          : `${selected.title} is now published on the marketplace.`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update status');
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    try {
      const created = await onCreateProduct({
        title: newTitle,
        price: Number(newPrice),
        orderType: newType,
        dailyCapacityCap: Number(newCap),
        maxQtyPerOrder: 2,
        leadTimeHours: newType === 'ready-stock' ? 0 : 24,
      });
      setNewOpen(false);
      setNewTitle('');
      setSelectedId(created.id);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="bg-light-surface border-b border-light-outline-variant px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Product &amp; Capacity Editor
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Configure order types, lead times, cut-off rules, and daily slot caps
          </p>
        </div>
        {selected && !isStaff && (
          <div className="flex items-center gap-sm">
            <button
              type="button"
              disabled={saving}
              onClick={handleTogglePause}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
            >
              {selected.status === 'published' ? 'Pause Listing' : 'Publish Listing'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 w-full p-md sm:p-lg md:p-xl grid grid-cols-1 lg:grid-cols-12 gap-xl items-start max-w-[1200px]">
        {isStaff && (
          <div className="lg:col-span-12 p-md rounded-md bg-light-surface-variant text-light-on-surface font-body text-body-md">
            Staff view is read-only for pricing and catalogue settings. Contact the business owner to modify product limits.
          </div>
        )}

        {/* Left: Product Catalogue List */}
        <section className="lg:col-span-5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Catalogue ({products.length})
            </h2>
            {!isStaff && (
              <button
                type="button"
                onClick={() => setNewOpen(true)}
                className="px-md py-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:opacity-90"
              >
                + New Product
              </button>
            )}
          </div>
          <div className="divide-y divide-light-surface-container">
            {products.map((prod) => {
              const active = prod.id === selected?.id;
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => setSelectedId(prod.id)}
                  className={`w-full p-md flex items-center justify-between gap-sm text-left transition-colors ${
                    active ? 'bg-light-surface-variant/50' : 'hover:bg-light-surface-container-low'
                  }`}
                >
                  <div>
                    <div className="font-headline text-title-md text-light-on-surface">
                      {prod.title}
                    </div>
                    <div className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                      {prod.orderType === 'pre-order'
                        ? 'Pre-Order'
                        : prod.orderType === 'ready-stock'
                          ? 'Ready Stock'
                          : prod.orderType === 'made-to-order'
                            ? 'Made-to-Order'
                            : 'Custom Request'}{' '}
                      · ${prod.price.toFixed(2)} ·{' '}
                      {prod.orderType === 'ready-stock'
                        ? `${prod.stockOnHand ?? 0} in stock`
                        : `Cap ${prod.dailyCapacityCap}/day`}
                    </div>
                  </div>
                  <span
                    className={`px-sm py-xs rounded-full font-label text-label-sm shrink-0 ${
                      prod.status === 'published'
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {prod.status === 'published' ? 'Published' : 'Paused'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Product Configuration Form */}
        {selected && (
          <section className="lg:col-span-7 p-lg sm:p-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-lg">
            {saveMessage && (
              <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
                {saveMessage}
              </div>
            )}
            {errorMessage && (
              <div
                role="alert"
                className="p-md rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
              >
                {errorMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">Product Title</span>
                <input
                  type="text"
                  disabled={isStaff}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md disabled:opacity-60"
                />
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">Unit Price ($)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  disabled={isStaff}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums disabled:opacity-60"
                />
              </label>
            </div>

            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Order Type</span>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-sm">
                {ORDER_TYPES.map((ot) => {
                  const active = orderType === ot.key;
                  return (
                    <button
                      key={ot.key}
                      type="button"
                      disabled={isStaff}
                      onClick={() => setOrderType(ot.key)}
                      className={`py-sm px-md rounded-full font-label text-label-md whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                      }`}
                    >
                      {ot.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-md pt-md border-t border-light-surface-container">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Daily Capacity Cap
                </span>
                <input
                  type="number"
                  min="1"
                  disabled={isStaff}
                  value={dailyCap}
                  onChange={(e) => setDailyCap(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums disabled:opacity-60"
                />
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Max Qty / Order
                </span>
                <input
                  type="number"
                  min="1"
                  disabled={isStaff}
                  value={maxQty}
                  onChange={(e) => setMaxQty(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums disabled:opacity-60"
                />
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Lead Time (Hours)
                </span>
                <input
                  type="number"
                  min="0"
                  disabled={isStaff}
                  value={leadTime}
                  onChange={(e) => setLeadTime(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums disabled:opacity-60"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Order Cut-Off Rule
                </span>
                <input
                  type="text"
                  disabled={isStaff}
                  value={cutoffRule}
                  onChange={(e) => setCutoffRule(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md disabled:opacity-60"
                />
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Fulfillment Methods
                </span>
                <select
                  disabled={isStaff}
                  value={fulfillmentText}
                  onChange={(e) => setFulfillmentText(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md disabled:opacity-60"
                >
                  <option value="Pickup & Local Delivery">Pickup &amp; Local Delivery</option>
                  <option value="Pickup Only">Pickup Only</option>
                </select>
              </label>
            </div>
          </section>
        )}
      </main>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New Product Listing"
        subtitle="Creates a published listing immediately visible on the SmartStock marketplace"
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Product Title</span>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Cardamom Brioche Knot (4 pcs)"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Unit Price ($)</span>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Daily Cap</span>
              <input
                type="number"
                min="1"
                required
                value={newCap}
                onChange={(e) => setNewCap(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
              />
            </label>
          </div>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Order Type</span>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as OrderType)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            >
              <option value="pre-order">Pre-Order</option>
              <option value="ready-stock">Ready Stock</option>
              <option value="made-to-order">Made-to-Order</option>
              <option value="custom">Custom Request</option>
            </select>
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Publish Listing
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
