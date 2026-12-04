import type { InventoryItem } from '../../src/types.ts';
import { getRepository } from '../config/database.ts';
import { ERROR_CODES } from '../constants/domain.ts';
import { AppError } from '../middlewares/errorHandler.ts';
import { recordSecurityDenial } from '../middlewares/rbac.ts';
import type { StoredUser } from '../repositories/types.ts';
import { nowLabel } from '../utils/time.ts';

export const inventoryService = {
  async createItem(
    user: StoredUser,
    input: {
      name: string;
      category: 'Raw Material' | 'Finished Goods';
      onHand: number;
      threshold: number;
      unit: string;
      expiryDate?: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const businessId = user.businessId || 'biz_hearth';
      const item: InventoryItem = {
        id: `inv_${Date.now()}`,
        businessId,
        name: input.name.trim(),
        category: input.category || 'Raw Material',
        onHand: Number(input.onHand),
        reserved: 0,
        threshold: Number(input.threshold),
        unit: input.unit.trim(),
        expiryDate: input.expiryDate,
        lastUpdated: nowLabel(),
      };
      db.inventory.push(item);
      db.movements.unshift({
        id: `mov_${Date.now()}`,
        businessId,
        itemId: item.id,
        itemName: item.name,
        type: 'receipt',
        delta: item.onHand,
        unit: item.unit,
        reason: 'Initial stock entry',
        actor: user.role === 'business_staff' ? 'Staff' : 'Owner',
        timestamp: nowLabel(),
      });
      return item;
    });
  },

  async recordMovement(
    user: StoredUser,
    itemId: string,
    input: {
      type: 'receipt' | 'wastage' | 'correction' | 'consumption';
      quantity: number;
      reason: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const item = db.inventory.find((i) => i.id === itemId);
      if (!item) {
        throw new AppError(404, 'Inventory item not found', ERROR_CODES.NOT_FOUND);
      }
      if (user.role !== 'admin' && item.businessId !== user.businessId) {
        recordSecurityDenial(user, 'cross-tenant stock movement denied', 'inventory', item.id, 'Tenant violation');
        throw new AppError(403, 'Cross-tenant access denied.', ERROR_CODES.FORBIDDEN);
      }

      const absQty = Number(input.quantity);
      const delta = input.type === 'receipt' ? absQty : -absQty;
      const nextOnHand = Number((item.onHand + delta).toFixed(2));
      if (nextOnHand < 0) {
        throw new AppError(
          400,
          `Stock cannot fall below zero (currently ${item.onHand} ${item.unit}).`,
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      item.onHand = nextOnHand;
      item.lastUpdated = nowLabel();

      if (item.linkedProductId) {
        const prod = db.products.find((p) => p.id === item.linkedProductId);
        if (prod) prod.stockOnHand = Math.max(0, Math.floor(nextOnHand));
      }

      const movement = {
        id: `mov_${Date.now()}`,
        businessId: item.businessId,
        itemId: item.id,
        itemName: item.name,
        type: input.type,
        delta,
        unit: item.unit,
        reason: input.reason.trim(),
        actor: user.role === 'business_staff' ? 'Staff' : 'Owner',
        timestamp: nowLabel(),
      };
      db.movements.unshift(movement);

      if (input.type === 'wastage' || input.type === 'correction') {
        db.auditEvents.unshift({
          id: `aud_${Date.now()}`,
          actor: `${user.name} (${user.role === 'business_staff' ? 'Staff' : 'Owner'})`,
          actorRole: user.role,
          action: `recorded ${input.type} on`,
          targetType: 'inventory',
          targetId: item.id,
          targetName: `${item.name} (${delta} ${item.unit})`,
          reason: input.reason.trim(),
          timestamp: nowLabel(),
        });
      }

      return { item, movement };
    });
  },
};
