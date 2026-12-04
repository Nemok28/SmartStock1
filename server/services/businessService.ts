import type { Business, FulfillmentMethod, Order, OrderStatus, OrderType, Product, ProductStatus } from '../../src/types.ts';
import { getRepository } from '../config/database.ts';
import { ERROR_CODES, VALID_TRANSITIONS } from '../constants/domain.ts';
import { AppError } from '../middlewares/errorHandler.ts';
import { recordSecurityDenial } from '../middlewares/rbac.ts';
import type { StoredUser } from '../repositories/types.ts';
import { IMAGE_ASSETS } from '../seed.ts';
import { nowLabel } from '../utils/time.ts';
import { releaseOrderAllocations } from './orderRelease.ts';

export const businessService = {
  async submitApplication(
    user: StoredUser,
    input: {
      name: string;
      category: string;
      specialty?: string;
      location: string;
      address?: string;
      ownerName?: string;
      evidenceStatus?: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const dup = db.businesses.find(
        (b) => b.name.trim().toLowerCase() === input.name.trim().toLowerCase()
      );
      if (dup) {
        throw new AppError(
          409,
          'A business application with this name already exists.',
          ERROR_CODES.CONFLICT
        );
      }

      const newBiz: Business = {
        id: `biz_${Date.now()}`,
        name: input.name.trim(),
        category: input.category,
        specialty: input.specialty || input.category,
        location: input.location,
        address: input.address || `${input.location} Local District`,
        distanceKm: 1.6,
        ownerName: input.ownerName || user.name,
        ownerUserId: user.id,
        status: 'pending',
        evidenceStatus: input.evidenceStatus || 'Permit & ID Uploaded',
        submittedAt: nowLabel(),
        fulfillmentMethods: ['pickup'],
        cutoffSummary: 'Cut-off Fri 18:00',
        availabilityHighlight: 'Pending Review',
        primaryActionLabel: 'View Menu',
        primaryOrderTypeBadge: 'Pre-Order',
        imageUrl: IMAGE_ASSETS.kayaKitchen,
        dateWindows: ['sat'],
        cancellationPolicy: 'Free cancellation up to 12 hours before cut-off.',
      };

      db.businesses.unshift(newBiz);
      db.auditEvents.unshift({
        id: `aud_${Date.now()}`,
        actor: user.name,
        actorRole: user.role,
        action: 'submitted business application for',
        targetType: 'business',
        targetId: newBiz.id,
        targetName: newBiz.name,
        reason: 'New onboarding request',
        timestamp: nowLabel(),
      });
      return newBiz;
    });
  },

  async updateProfile(
    user: StoredUser,
    patch: {
      specialty?: string;
      location?: string;
      address?: string;
      cutoffSummary?: string;
      cancellationPolicy?: string;
      availabilityHighlight?: string;
      fulfillmentMethods?: FulfillmentMethod[];
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const targetBusinessId = user.businessId;
      const biz = db.businesses.find((b) => b.id === targetBusinessId || b.ownerUserId === user.id);
      if (!biz) {
        throw new AppError(404, 'Business profile not found', ERROR_CODES.NOT_FOUND);
      }
      if (user.role !== 'admin' && biz.id !== user.businessId && biz.ownerUserId !== user.id) {
        recordSecurityDenial(user, 'cross-tenant business profile update', 'business', biz.id, 'Tenant violation');
        throw new AppError(403, 'Forbidden', ERROR_CODES.FORBIDDEN);
      }

      if (patch.specialty !== undefined) biz.specialty = patch.specialty;
      if (patch.location !== undefined) biz.location = patch.location;
      if (patch.address !== undefined) biz.address = patch.address;
      if (patch.cutoffSummary !== undefined) biz.cutoffSummary = patch.cutoffSummary;
      if (patch.cancellationPolicy !== undefined) biz.cancellationPolicy = patch.cancellationPolicy;
      if (patch.availabilityHighlight !== undefined) biz.availabilityHighlight = patch.availabilityHighlight;
      if (patch.fulfillmentMethods !== undefined) biz.fulfillmentMethods = patch.fulfillmentMethods;

      return biz;
    });
  },

  async transitionOrder(
    user: StoredUser,
    orderId: string,
    input: {
      nextStatus: OrderStatus;
      proposedWindow?: string;
      proposedReason?: string;
      reason?: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const order = db.orders.find((o) => o.id === orderId);
      if (!order) {
        throw new AppError(404, 'Order not found', ERROR_CODES.NOT_FOUND);
      }
      if (user.role !== 'admin' && order.businessId !== user.businessId) {
        recordSecurityDenial(user, 'cross-tenant order access denied', 'order', order.id, 'Tenant boundary violation');
        throw new AppError(403, 'Cross-tenant access denied.', ERROR_CODES.FORBIDDEN);
      }

      const allowed = VALID_TRANSITIONS[order.orderStatus] || [];
      if (!allowed.includes(input.nextStatus)) {
        throw new AppError(
          400,
          `Invalid state transition from "${order.orderStatus}" to "${input.nextStatus}".`,
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      order.orderStatus = input.nextStatus;
      if (input.nextStatus === 'change_requested') {
        order.proposedWindow = input.proposedWindow || 'Sun, Dec 6 (10:00–13:00)';
        order.proposedReason = input.proposedReason || 'Preparation schedule adjusted by seller.';
      }

      if (input.nextStatus === 'rejected' || input.nextStatus === 'cancelled') {
        const label = input.nextStatus === 'rejected' ? 'Rejected' : 'Cancelled by seller';
        releaseOrderAllocations(db, order, user.name, `${label} #${order.id}`);
      }

      if (input.nextStatus === 'fulfilled') {
        if (order.paymentStatus === 'pay_at_pickup') {
          order.paymentStatus = 'paid';
          order.paymentMethodLabel = 'Paid at Pickup';
        }
        const invItem = db.inventory.find(
          (i) => i.businessId === order.businessId && i.linkedProductId === order.productId
        );
        if (invItem) {
          invItem.onHand = Math.max(0, invItem.onHand - order.quantity);
          invItem.reserved = Math.max(0, invItem.reserved - order.quantity);
          db.movements.unshift({
            id: `mov_${Date.now()}`,
            businessId: order.businessId,
            itemId: invItem.id,
            itemName: invItem.name,
            type: 'consumption',
            delta: -order.quantity,
            unit: invItem.unit,
            reason: `Fulfilled #${order.id}`,
            orderId: order.id,
            actor: user.name,
            timestamp: nowLabel(),
          });
        }
      }

      order.history.push({
        status: input.nextStatus,
        actor: `${user.name} (${user.role === 'business_staff' ? 'Staff' : 'Owner'})`,
        timestamp: nowLabel(),
        note: input.reason || input.proposedReason,
      });

      db.notifications.unshift({
        id: `not_${Date.now()}`,
        recipientId: order.customerId,
        role: 'customer',
        title: `Order #${order.id} ${input.nextStatus.replace('_', ' ')}`,
        message:
          input.nextStatus === 'change_requested'
            ? `${order.businessName} proposed ${order.proposedWindow}. Please review.`
            : `Status updated to ${input.nextStatus} for ${order.productTitle}.`,
        orderId: order.id,
        timestamp: nowLabel(),
        read: false,
      });

      return order;
    });
  },

  async createProduct(
    user: StoredUser,
    body: {
      title: string;
      description?: string;
      price: number;
      orderType?: OrderType;
      dailyCapacityCap?: number;
      maxQtyPerOrder?: number;
      leadTimeHours?: number;
      cutoffRule?: string;
      fulfillmentMethods?: FulfillmentMethod[];
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const businessId = user.businessId || 'biz_hearth';
      const cap = Math.max(1, Number(body.dailyCapacityCap) || 10);
      const product: Product = {
        id: `prod_${Date.now()}`,
        businessId,
        title: body.title.trim(),
        description:
          body.description?.trim() || 'Freshly prepared small-batch listing from our kitchen.',
        price: Number(body.price),
        orderType: body.orderType || 'pre-order',
        status: 'published',
        dailyCapacityCap: cap,
        maxQtyPerOrder: Math.max(1, Number(body.maxQtyPerOrder) || 2),
        leadTimeHours: Math.max(0, Number(body.leadTimeHours) || 24),
        cutoffRule: body.cutoffRule || '18:00 day before fulfillment',
        fulfillmentMethods: body.fulfillmentMethods?.length
          ? body.fulfillmentMethods
          : ['pickup', 'delivery'],
        deliveryFee: 4.0,
        stockOnHand: body.orderType === 'ready-stock' ? cap : undefined,
        imageUrl: IMAGE_ASSETS.hearthCrumb,
        cancellationPolicy: 'Free cancellation up to 12 hours before cut-off.',
        slots: [
          {
            id: `slot_${Date.now()}_sat`,
            dateKey: 'sat',
            dateLabel: 'Sat, Dec 5',
            timeWindow: '09:00–12:00',
            cutoffLabel: body.cutoffRule || 'Cut-off Fri 18:00',
            capacity: cap,
            remaining: cap,
          },
        ],
      };
      db.products.push(product);
      return product;
    });
  },

  async updateProduct(
    user: StoredUser,
    productId: string,
    patch: {
      title?: string;
      description?: string;
      price?: number;
      orderType?: OrderType;
      status?: ProductStatus;
      dailyCapacityCap?: number;
      maxQtyPerOrder?: number;
      leadTimeHours?: number;
      cutoffRule?: string;
      fulfillmentMethods?: FulfillmentMethod[];
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const product = db.products.find((p) => p.id === productId);
      if (!product) {
        throw new AppError(404, 'Product not found', ERROR_CODES.NOT_FOUND);
      }
      if (user.role !== 'admin' && product.businessId !== user.businessId) {
        recordSecurityDenial(user, 'cross-tenant product edit', 'product', product.id, 'Tenant violation');
        throw new AppError(403, 'Cannot modify another business product.', ERROR_CODES.FORBIDDEN);
      }

      if (patch.title !== undefined) product.title = patch.title.trim();
      if (patch.description !== undefined) product.description = patch.description;
      if (patch.price !== undefined) product.price = Number(patch.price);
      if (patch.orderType !== undefined) product.orderType = patch.orderType;
      if (patch.status !== undefined) product.status = patch.status;
      if (patch.dailyCapacityCap !== undefined) {
        const newCap = Number(patch.dailyCapacityCap);
        const diff = newCap - product.dailyCapacityCap;
        product.dailyCapacityCap = newCap;
        product.slots.forEach((s) => {
          s.capacity = newCap;
          s.remaining = Math.max(0, Math.min(newCap, s.remaining + diff));
        });
      }
      if (patch.maxQtyPerOrder !== undefined) product.maxQtyPerOrder = Number(patch.maxQtyPerOrder);
      if (patch.leadTimeHours !== undefined) product.leadTimeHours = Number(patch.leadTimeHours);
      if (patch.cutoffRule !== undefined) product.cutoffRule = patch.cutoffRule;
      if (patch.fulfillmentMethods !== undefined) product.fulfillmentMethods = patch.fulfillmentMethods;

      return product;
    });
  },

  async updateEnquiry(
    user: StoredUser,
    enquiryId: string,
    input: { status: 'Quoted' | 'Converted' | 'Declined'; quotedPrice?: number }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const enquiry = db.enquiries.find((e) => e.id === enquiryId);
      if (!enquiry) {
        throw new AppError(404, 'Enquiry not found', ERROR_CODES.NOT_FOUND);
      }
      if (user.role !== 'admin' && enquiry.businessId !== user.businessId) {
        recordSecurityDenial(user, 'cross-tenant enquiry update', 'order', enquiry.id, 'Tenant violation');
        throw new AppError(403, 'Cross-tenant access denied.', ERROR_CODES.FORBIDDEN);
      }
      if (enquiry.status === 'Converted' || enquiry.status === 'Declined') {
        throw new AppError(
          400,
          `Enquiry is already in terminal state "${enquiry.status}".`,
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      if (input.quotedPrice !== undefined) {
        enquiry.quotedPrice = Number(input.quotedPrice);
      }
      enquiry.status = input.status;

      let convertedOrder: Order | undefined;
      if (input.status === 'Converted') {
        const unitPrice = Number(enquiry.quotedPrice ?? input.quotedPrice ?? 0);
        if (unitPrice <= 0) {
          throw new AppError(
            400,
            'A positive quotedPrice is required to convert an enquiry into an order.',
            ERROR_CODES.VALIDATION_ERROR
          );
        }
        const biz = db.businesses.find((b) => b.id === enquiry.businessId);
        const orderId = `ORD-${Math.floor(4830 + Math.random() * 5000)}`;
        const total = Number((unitPrice * enquiry.quantity).toFixed(2));
        convertedOrder = {
          id: orderId,
          customerId: enquiry.customerId,
          customerName: enquiry.customerName,
          businessId: enquiry.businessId,
          businessName: enquiry.businessName,
          productId: enquiry.productId || 'custom_enquiry',
          productTitle: enquiry.productTitle,
          orderType: 'custom',
          quantity: enquiry.quantity,
          unitPrice,
          fulfillmentMethod: 'pickup',
          fulfillmentFee: 0,
          totalAmount: total,
          windowLabel: enquiry.targetDate,
          dueDateKey: 'sat',
          orderStatus: 'accepted',
          paymentStatus: 'pay_at_pickup',
          paymentMethodLabel: 'Pay at Pickup',
          cancellationEligible: true,
          cancellationNote: biz?.cancellationPolicy || 'Custom order policy applies.',
          pickupAddress: biz?.address || 'Seller pickup counter',
          createdAt: nowLabel(),
          history: [
            {
              status: 'accepted',
              actor: `${user.name} (Converted enquiry ${enquiry.id})`,
              timestamp: nowLabel(),
            },
          ],
        };
        db.orders.unshift(convertedOrder);
      }

      db.notifications.unshift({
        id: `not_${Date.now()}`,
        recipientId: enquiry.customerId,
        role: 'customer',
        title: `Enquiry ${enquiry.id} ${input.status.toLowerCase()}`,
        message:
          input.status === 'Converted' && convertedOrder
            ? `${enquiry.businessName} converted ${enquiry.productTitle} into order #${convertedOrder.id}.`
            : `${enquiry.businessName} updated your enquiry (${enquiry.productTitle}) to ${input.status}.`,
        ...(convertedOrder ? { orderId: convertedOrder.id } : {}),
        timestamp: nowLabel(),
        read: false,
      });

      return { enquiry, order: convertedOrder };
    });
  },

  async getReports(user: StoredUser) {
    const repo = await getRepository();
    const db = await repo.readSnapshot();
    const businessId = user.role === 'admin' ? undefined : user.businessId;

    const orders = businessId ? db.orders.filter((o) => o.businessId === businessId) : db.orders;
    const inventory = businessId ? db.inventory.filter((i) => i.businessId === businessId) : db.inventory;
    const movements = businessId ? db.movements.filter((m) => m.businessId === businessId) : db.movements;

    const confirmedOrders = orders.filter((o) => !['cancelled', 'rejected'].includes(o.orderStatus));
    const fulfilledOrders = orders.filter((o) => o.orderStatus === 'fulfilled');
    const grossSales = Number(
      confirmedOrders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2)
    );
    const totalRefunded = Number(
      orders.reduce((sum, o) => sum + (o.refundAmount || 0), 0).toFixed(2)
    );

    const wastageMovements = movements.filter((m) => m.type === 'wastage');
    const wastageUnits = Number(
      wastageMovements.reduce((sum, m) => sum + Math.abs(m.delta), 0).toFixed(2)
    );
    const lowStockItems = inventory.filter((i) => i.onHand - i.reserved <= i.threshold);

    return {
      scopeBusinessId: businessId || 'all',
      salesSummary: {
        totalOrders: orders.length,
        confirmedOrders: confirmedOrders.length,
        fulfilledOrders: fulfilledOrders.length,
        fulfillmentRate:
          confirmedOrders.length > 0
            ? Number((fulfilledOrders.length / confirmedOrders.length).toFixed(2))
            : 0,
        grossSales,
        totalRefunded,
        netSales: Number((grossSales - totalRefunded).toFixed(2)),
      },
      inventorySummary: {
        totalItems: inventory.length,
        lowStockCount: lowStockItems.length,
        lowStockItemIds: lowStockItems.map((i) => i.id),
        wastageEventsRecorded: wastageMovements.length,
        wastageUnitsRecorded: wastageUnits,
        hasRecordedWastage: wastageMovements.length > 0,
      },
    };
  },
};
