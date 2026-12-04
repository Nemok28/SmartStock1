import type { FulfillmentMethod, Order } from '../../src/types.ts';
import { getRepository } from '../config/database.ts';
import { ERROR_CODES, SELF_CANCELLABLE_STATUSES } from '../constants/domain.ts';
import { AppError } from '../middlewares/errorHandler.ts';
import { recordSecurityDenial } from '../middlewares/rbac.ts';
import type { StoredUser } from '../repositories/types.ts';
import { nowLabel } from '../utils/time.ts';
import { releaseOrderAllocations } from './orderRelease.ts';

export const orderService = {
  async createOrder(
    user: StoredUser,
    input: {
      productId: string;
      quantity: number;
      fulfillmentMethod: FulfillmentMethod;
      slotId?: string;
      paymentMode?: 'card' | 'pay_at_pickup';
      idempotencyKey?: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      if (input.idempotencyKey) {
        const existing = db.orders.find(
          (o) => o.idempotencyKey === input.idempotencyKey && o.customerId === user.id
        );
        if (existing) {
          return { order: existing, deduplicated: true };
        }
      }

      const product = db.products.find((p) => p.id === input.productId);
      if (!product || product.status !== 'published') {
        throw new AppError(
          400,
          'This product is currently unavailable or paused.',
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      const business = db.businesses.find((b) => b.id === product.businessId);
      if (!business || business.status !== 'approved') {
        throw new AppError(
          400,
          'This seller is not currently accepting orders.',
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > product.maxQtyPerOrder) {
        throw new AppError(
          400,
          `Quantity must be between 1 and ${product.maxQtyPerOrder} per order.`,
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      if (!product.fulfillmentMethods.includes(input.fulfillmentMethod)) {
        throw new AppError(
          400,
          `Selected fulfillment method (${input.fulfillmentMethod}) is not available for this item.`,
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      let windowLabel = product.cutoffRule;
      let dueDateKey = 'sat';
      const chosenSlot = input.slotId
        ? product.slots.find((s) => s.id === input.slotId)
        : product.slots[0];

      if (input.slotId && !chosenSlot) {
        throw new AppError(400, 'Selected capacity slot was not found.', ERROR_CODES.VALIDATION_ERROR);
      }

      if (chosenSlot) {
        if (chosenSlot.remaining < input.quantity) {
          throw new AppError(
            409,
            `Only ${chosenSlot.remaining} slot(s) left for ${chosenSlot.dateLabel}. Please select another window.`,
            ERROR_CODES.CONFLICT
          );
        }
        chosenSlot.remaining -= input.quantity;
        windowLabel = `${chosenSlot.dateLabel} (${chosenSlot.timeWindow})`;
        dueDateKey = chosenSlot.dateKey;
      }

      if (product.orderType === 'ready-stock') {
        const currentStock = product.stockOnHand ?? 0;
        if (currentStock < input.quantity) {
          throw new AppError(
            409,
            `Insufficient ready stock (${currentStock} left).`,
            ERROR_CODES.CONFLICT
          );
        }
        product.stockOnHand = currentStock - input.quantity;

        const invItem = db.inventory.find(
          (i) => i.businessId === business.id && i.linkedProductId === product.id
        );
        if (invItem) {
          if (invItem.onHand - invItem.reserved < input.quantity) {
            throw new AppError(
              409,
              'Finished stock already reserved by another customer.',
              ERROR_CODES.CONFLICT
            );
          }
          invItem.reserved += input.quantity;
          invItem.lastUpdated = nowLabel();
          db.movements.unshift({
            id: `mov_${Date.now()}`,
            businessId: business.id,
            itemId: invItem.id,
            itemName: invItem.name,
            type: 'reservation',
            delta: -input.quantity,
            unit: invItem.unit,
            reason: 'Order reservation',
            actor: 'System',
            timestamp: nowLabel(),
          });
        }
      }

      const fee = input.fulfillmentMethod === 'delivery' ? product.deliveryFee : 0;
      const total = Number((product.price * input.quantity + fee).toFixed(2));
      const orderNumber = `ORD-${Math.floor(4830 + Math.random() * 5000)}`;
      const isPayNow = input.paymentMode !== 'pay_at_pickup';

      const newOrder: Order = {
        id: orderNumber,
        idempotencyKey: input.idempotencyKey,
        customerId: user.id,
        customerName: user.name,
        businessId: business.id,
        businessName: business.name,
        productId: product.id,
        productTitle: product.title,
        orderType: product.orderType,
        quantity: input.quantity,
        unitPrice: product.price,
        fulfillmentMethod: input.fulfillmentMethod,
        fulfillmentFee: fee,
        totalAmount: total,
        slotId: chosenSlot?.id,
        windowLabel,
        dueDateKey,
        orderStatus: 'submitted',
        paymentStatus: isPayNow ? 'paid' : 'pay_at_pickup',
        paymentMethodLabel: isPayNow ? 'Paid (Card •••• 4242)' : 'Pay at Pickup',
        cancellationEligible: true,
        cancellationNote: product.cancellationPolicy,
        pickupAddress: business.address,
        createdAt: nowLabel(),
        history: [
          {
            status: 'submitted',
            actor: user.name,
            timestamp: nowLabel(),
          },
        ],
      };

      db.orders.unshift(newOrder);

      if (db.movements[0]?.reason === 'Order reservation') {
        db.movements[0].reason = `Order #${orderNumber}`;
        db.movements[0].orderId = orderNumber;
      }

      db.notifications.unshift(
        {
          id: `not_${Date.now()}_c`,
          recipientId: user.id,
          role: 'customer',
          title: `Order #${orderNumber} submitted`,
          message: `${input.quantity} × ${product.title} with ${business.name} for ${windowLabel}.`,
          orderId: orderNumber,
          timestamp: nowLabel(),
          read: false,
        },
        {
          id: `not_${Date.now()}_b`,
          recipientId: business.ownerUserId,
          role: 'business_owner',
          title: `New order #${orderNumber}`,
          message: `${user.name} ordered ${input.quantity} × ${product.title} (${windowLabel}).`,
          orderId: orderNumber,
          timestamp: nowLabel(),
          read: false,
        }
      );

      return { order: newOrder, deduplicated: false };
    });
  },

  async approveOrderChange(user: StoredUser, orderId: string) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) {
        throw new AppError(404, 'Order not found', ERROR_CODES.NOT_FOUND);
      }
      if (order.customerId !== user.id && user.role !== 'admin') {
        recordSecurityDenial(user, 'unauthorized order approval attempt', 'order', order.id, 'Customer mismatch');
        throw new AppError(403, 'Forbidden', ERROR_CODES.FORBIDDEN);
      }
      if (order.orderStatus !== 'change_requested') {
        throw new AppError(400, 'No pending change proposal on this order.', ERROR_CODES.VALIDATION_ERROR);
      }
      if (order.proposedWindow) {
        order.windowLabel = order.proposedWindow;
      }
      order.orderStatus = 'accepted';
      order.history.push({
        status: 'accepted',
        actor: `${user.name} (Approved change)`,
        timestamp: nowLabel(),
      });
      return order;
    });
  },

  async cancelOrder(user: StoredUser, orderId: string, reason?: string) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) {
        throw new AppError(404, 'Order not found', ERROR_CODES.NOT_FOUND);
      }
      if (order.customerId !== user.id && user.role !== 'admin') {
        recordSecurityDenial(user, 'unauthorized order cancel', 'order', order.id, 'Customer mismatch');
        throw new AppError(403, 'Forbidden', ERROR_CODES.FORBIDDEN);
      }
      if (!SELF_CANCELLABLE_STATUSES.includes(order.orderStatus)) {
        throw new AppError(
          400,
          'Orders already in preparation or fulfilled cannot be self-cancelled.',
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      order.orderStatus = 'cancelled';
      releaseOrderAllocations(db, order, user.name, `Cancelled #${order.id}`);

      order.history.push({
        status: 'cancelled',
        actor: user.name,
        timestamp: nowLabel(),
        note: reason || 'Cancelled by customer',
      });
      return order;
    });
  },

  async createEnquiry(
    user: StoredUser,
    input: {
      businessId: string;
      productId?: string;
      productTitle: string;
      targetDate: string;
      quantity: number;
      notes: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const biz = db.businesses.find((b) => b.id === input.businessId);
      if (!biz || biz.status !== 'approved') {
        throw new AppError(400, 'Seller not available for enquiries.', ERROR_CODES.VALIDATION_ERROR);
      }
      const item = {
        id: `ENQ-${Math.floor(100 + Math.random() * 900)}`,
        customerId: user.id,
        customerName: user.name,
        businessId: biz.id,
        businessName: biz.name,
        productId: input.productId,
        productTitle: input.productTitle || 'Custom Order Request',
        targetDate: input.targetDate,
        quantity: Math.max(1, Number(input.quantity) || 1),
        notes: input.notes,
        status: 'Submitted' as const,
        createdAt: nowLabel(),
      };
      db.enquiries.unshift(item);
      db.notifications.unshift({
        id: `not_${Date.now()}`,
        recipientId: biz.ownerUserId,
        role: 'business_owner',
        title: `New custom enquiry ${item.id}`,
        message: `${user.name} requested a quote for ${item.productTitle}.`,
        timestamp: nowLabel(),
        read: false,
      });
      return item;
    });
  },

  async listOrders(
    user: StoredUser,
    filters: { status?: string; dueDateKey?: string; page: number; limit: number }
  ) {
    const repo = await getRepository();
    const db = await repo.readSnapshot();

    let scoped =
      user.role === 'admin'
        ? db.orders
        : user.role === 'business_owner' || user.role === 'business_staff'
          ? db.orders.filter((o) => o.businessId === user.businessId || o.customerId === user.id)
          : db.orders.filter((o) => o.customerId === user.id);

    if (filters.status) {
      scoped = scoped.filter((o) => o.orderStatus === filters.status);
    }
    if (filters.dueDateKey) {
      scoped = scoped.filter((o) => o.dueDateKey === filters.dueDateKey);
    }

    const total = scoped.length;
    const offset = (filters.page - 1) * filters.limit;
    const orders = scoped.slice(offset, offset + filters.limit);
    return {
      orders,
      meta: { total, page: filters.page, limit: filters.limit },
    };
  },

  async createSupportCase(
    user: StoredUser,
    input: {
      orderId: string;
      title: string;
      description: string;
      requestedRefundAmount?: number;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const order = db.orders.find((o) => o.id === input.orderId);
      if (!order) {
        throw new AppError(404, 'Order not found', ERROR_CODES.NOT_FOUND);
      }
      if (order.customerId !== user.id && user.role !== 'admin') {
        recordSecurityDenial(user, 'unauthorized support case attempt', 'case', order.id, 'Customer mismatch');
        throw new AppError(403, 'Forbidden', ERROR_CODES.FORBIDDEN);
      }
      const supportCase = {
        id: `CASE-${Math.floor(110 + Math.random() * 890)}`,
        orderId: order.id,
        businessId: order.businessId,
        businessName: order.businessName,
        customerId: user.id,
        customerName: user.name,
        title: input.title || `Support inquiry for #${order.id}`,
        description: input.description,
        status: 'Open' as const,
        requestedRefundAmount: Number(input.requestedRefundAmount) || 0,
        assignedOwner: 'S. Patel (Ops)',
        createdAt: nowLabel(),
      };
      db.supportCases.unshift(supportCase);
      return supportCase;
    });
  },
};
