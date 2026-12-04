import React, { useState } from 'react';
import type { InventoryItem, StockMovement } from '../../types.ts';
import { Modal } from '../Modal.tsx';

interface BusinessInventoryViewProps {
  inventory: InventoryItem[];
  movements: StockMovement[];
  focusTab?: 'inventory' | 'movements';
  onCreateItem: (payload: {
    name: string;
    category: 'Raw Material' | 'Finished Goods';
    onHand: number;
    threshold: number;
    unit: string;
    expiryDate?: string;
  }) => Promise<void>;
  onRecordMovement: (
    itemId: string,
    payload: {
      type: 'receipt' | 'wastage' | 'correction' | 'consumption';
      quantity: number;
      reason: string;
    }
  ) => Promise<void>;
}

function movementBadgeClass(type: StockMovement['type']): string {
  switch (type) {
    case 'reservation':
      return 'bg-light-secondary-container text-light-on-secondary-container';
    case 'wastage':
      return 'bg-light-error-container text-light-on-error-container';
    case 'receipt':
      return 'bg-light-surface-container text-light-on-surface';
    case 'release':
      return 'bg-light-secondary-container text-light-on-secondary-container';
    default:
      return 'bg-light-surface-variant text-light-on-surface-variant';
  }
}

export const BusinessInventoryView: React.FC<BusinessInventoryViewProps> = ({
  inventory,
  movements,
  focusTab = 'inventory',
  onCreateItem,
  onRecordMovement,
}) => {
  const [modalMode, setModalMode] = useState<'receipt' | 'wastage' | 'correction' | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string>(inventory[0]?.id || '');
  const [qty, setQty] = useState('5');
  const [reason, setReason] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<'Raw Material' | 'Finished Goods'>('Raw Material');
  const [newOnHand, setNewOnHand] = useState('10');
  const [newThreshold, setNewThreshold] = useState('4');
  const [newUnit, setNewUnit] = useState('kg');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMode || !selectedItemId) return;
    setErrorMsg(null);
    try {
      await onRecordMovement(selectedItemId, {
        type: modalMode,
        quantity: Number(qty),
        reason: reason.trim() || `${modalMode} recorded`,
      });
      setFeedback(`Recorded ${modalMode} in stock ledger.`);
      setModalMode(null);
      setReason('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Stock movement failed');
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await onCreateItem({
        name: newName,
        category: newCat,
        onHand: Number(newOnHand),
        threshold: Number(newThreshold),
        unit: newUnit,
      });
      setAddOpen(false);
      setNewName('');
      setFeedback(`Added ${newName} to inventory records.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add item');
    }
  };

  return (
    <>
      <header className="bg-light-surface border-b border-light-outline-variant px-lg md:px-xl py-md flex flex-wrap items-center justify-between gap-md">
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {focusTab === 'movements'
              ? 'Immutable Stock Movement Ledger'
              : 'Inventory & Stock Movements'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Traceable finished goods, raw materials, reservations, and wastage logs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
          >
            + Add Material
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(inventory[0]?.id || '');
              setQty('1');
              setReason('End-of-day unsold');
              setErrorMsg(null);
              setModalMode('wastage');
            }}
            className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
          >
            Log Wastage
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedItemId(inventory[0]?.id || '');
              setQty('10');
              setReason('Supplier delivery');
              setErrorMsg(null);
              setModalMode('receipt');
            }}
            className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
          >
            + Receive Stock
          </button>
        </div>
      </header>

      <main className="flex-1 w-full p-md sm:p-lg md:p-xl flex flex-col gap-xl max-w-[1200px]">
        {feedback && (
          <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-label text-label-md flex items-center justify-between">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="underline text-label-sm">
              Dismiss
            </button>
          </div>
        )}

        {focusTab === 'inventory' && (
          <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
            <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Current Stock &amp; Thresholds
              </h2>
              <span className="font-label text-label-md text-light-on-surface-variant">
                Finished Goods &amp; Raw Materials
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface-variant">
                    <th className="py-md px-lg">Item</th>
                    <th className="py-md px-lg">Category</th>
                    <th className="py-md px-lg">On Hand</th>
                    <th className="py-md px-lg">Reserved</th>
                    <th className="py-md px-lg">Threshold</th>
                    <th className="py-md px-lg">Status</th>
                    <th className="py-md px-lg text-right">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container font-body text-body-md">
                  {inventory.map((item) => {
                    const isLow = item.onHand <= item.threshold;
                    return (
                      <tr key={item.id}>
                        <td className="py-md px-lg font-headline text-title-md text-light-on-surface">
                          {item.name}
                        </td>
                        <td className="py-md px-lg">{item.category}</td>
                        <td className="py-md px-lg font-mono tabular-nums">
                          {item.onHand} {item.unit}
                        </td>
                        <td className="py-md px-lg font-mono tabular-nums">
                          {item.reserved} {item.unit}
                        </td>
                        <td className="py-md px-lg font-mono tabular-nums">
                          {item.threshold} {item.unit}
                        </td>
                        <td className="py-md px-lg">
                          <span
                            className={`px-sm py-xs rounded-full font-label text-label-sm ${
                              isLow
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-light-secondary-container text-light-on-secondary-container'
                            }`}
                          >
                            {isLow ? 'Low Stock' : 'Healthy'}
                          </span>
                        </td>
                        <td className="py-md px-lg text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItemId(item.id);
                              setQty('2');
                              setReason('Manual stock count correction');
                              setErrorMsg(null);
                              setModalMode('correction');
                            }}
                            className="px-md py-xs rounded-full border border-light-outline-variant font-label text-label-sm hover:border-light-primary"
                          >
                            Correct
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Immutable Stock Movement History */}
        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <div className="p-lg border-b border-light-surface-container flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Stock Movement History
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              Immutable Ledger ({movements.length})
            </span>
          </div>
          <div className="divide-y divide-light-surface-container font-body text-body-md">
            {movements.map((mov) => (
              <div
                key={mov.id}
                className="px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-sm"
              >
                <div>
                  <span
                    className={`px-sm py-xs rounded-full font-label text-label-sm mr-sm capitalize ${movementBadgeClass(
                      mov.type
                    )}`}
                  >
                    {mov.type}
                  </span>
                  <span className="font-medium text-light-on-surface">{mov.itemName}</span> —{' '}
                  <span className="font-mono tabular-nums">
                    {mov.delta > 0 ? `+${mov.delta}` : mov.delta} {mov.unit}
                  </span>{' '}
                  <span className="text-light-on-surface-variant">({mov.reason})</span>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums shrink-0">
                  {mov.timestamp} · {mov.actor}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={
          modalMode === 'receipt'
            ? 'Receive Stock'
            : modalMode === 'wastage'
              ? 'Log Wastage'
              : 'Record Stock Correction'
        }
        subtitle="Appends an immutable entry to the Stock Movement Ledger"
      >
        <form onSubmit={handleMovement} className="flex flex-col gap-md">
          {errorMsg && (
            <div className="p-md rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md">
              {errorMsg}
            </div>
          )}
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Item</span>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.onHand} {i.unit} on hand)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Quantity ({modalMode === 'receipt' ? 'to add' : 'to deduct'})
            </span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Audit Reason (Required)
            </span>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Save Movement
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Inventory Material"
        subtitle="Create a tracked raw material or finished goods record with low-stock alert threshold"
      >
        <form onSubmit={handleCreateItem} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Item Name</span>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Cardamom Pods"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Category</span>
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as 'Raw Material' | 'Finished Goods')}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              >
                <option value="Raw Material">Raw Material</option>
                <option value="Finished Goods">Finished Goods</option>
              </select>
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">Unit</span>
              <input
                type="text"
                required
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="kg, L, units"
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">On Hand</span>
              <input
                type="number"
                step="0.5"
                min="0"
                required
                value={newOnHand}
                onChange={(e) => setNewOnHand(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Low-Stock Threshold
              </span>
              <input
                type="number"
                step="0.5"
                min="0"
                required
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
                className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md tabular-nums"
              />
            </label>
          </div>
          <div className="flex justify-end gap-sm pt-sm">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Add Item
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
