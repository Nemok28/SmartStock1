import type { Order } from '../../src/types.ts';
import type { SmartStockStore } from '../repositories/types.ts';
import { nowLabel } from '../utils/time.ts';

/** Releases reserved slot capacity, ready-stock, inventory reservation, and refunds paid orders. */
export function releaseOrderAllocations(
  db: SmartStockStore,
  order: Order,
  actorName: string,
  movementReason: string
): void {
  if (order.paymentStatus === 'paid') {
    order.paymentStatus = 'refunded';
    order.refundAmount = order.totalAmount;
  }

  const product = db.products.find((p) => p.id === order.productId);
  if (product) {
    const slot = product.slots.find((s) => s.id === order.slotId);
    if (slot) {
      slot.remaining = Math.min(slot.capacity, slot.remaining + order.quantity);
    }
    if (product.orderType === 'ready-stock' && typeof product.stockOnHand === 'number') {
      product.stockOnHand += order.quantity;
    }
  }

  const invItem = db.inventory.find(
    (i) => i.businessId === order.businessId && i.linkedProductId === order.productId
  );
  if (invItem) {
    invItem.reserved = Math.max(0, invItem.reserved - order.quantity);
    invItem.lastUpdated = nowLabel();
    db.movements.unshift({
      id: `mov_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      businessId: order.businessId,
      itemId: invItem.id,
      itemName: invItem.name,
      type: 'release',
      delta: order.quantity,
      unit: invItem.unit,
      reason: movementReason,
      orderId: order.id,
      actor: actorName,
      timestamp: nowLabel(),
    });
  }
}
