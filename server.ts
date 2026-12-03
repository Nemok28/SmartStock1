import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import type {
  AuditEvent,
  Business,
  InventoryItem,
  Order,
  OrderStatus,
  Product,
  UserRole,
  UserSession,
} from './src/types.ts';
import { IMAGE_ASSETS } from './server/seed.ts';
import { nowLabel, readDb, withDbTransaction } from './server/store.ts';

const PORT = 3000;

interface RequestContext {
  user: UserSession;
}

function getRequestContext(req: express.Request): RequestContext {
  const db = readDb();
  const userId = String(req.header('x-user-id') || 'usr_cust_1');
  const found = db.users.find((u) => u.id === userId) || db.users[0];
  return { user: found };
}

function logSecurityDenial(
  actor: UserSession,
  action: string,
  targetType: AuditEvent['targetType'],
  targetId: string,
  reason: string
): void {
  withDbTransaction((db) => {
    db.auditEvents.unshift({
      id: `aud_${Date.now()}`,
      actor: `${actor.name} (${actor.role})`,
      actorRole: actor.role,
      action,
      targetType,
      targetId,
      targetName: targetId,
      reason,
      timestamp: nowLabel(),
    });
  }).catch(() => undefined);
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  submitted: ['accepted', 'rejected', 'change_requested', 'cancelled'],
  accepted: ['preparing', 'change_requested', 'cancelled'],
  change_requested: ['accepted', 'cancelled', 'rejected'],
  preparing: ['ready', 'cancelled'],
  ready: ['fulfilled', 'cancelled'],
  fulfilled: [],
  cancelled: [],
  rejected: [],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'smartstock-api' });
  });

  // Bootstrap all role-scoped state for the active user session
  app.get('/api/bootstrap', (req, res) => {
    const db = readDb();
    const { user } = getRequestContext(req);
    const role: UserRole = user.role;

    const approvedBusinesses = db.businesses.filter((b) => b.status === 'approved');
    const approvedIds = new Set(approvedBusinesses.map((b) => b.id));
    const publicProducts = db.products.filter(
      (p) => approvedIds.has(p.businessId) && p.status === 'published'
    );

    const visibleBusinesses =
      role === 'admin'
        ? db.businesses
        : role === 'business_owner' || role === 'business_staff'
          ? db.businesses.filter((b) => b.status === 'approved' || b.id === user.businessId)
          : approvedBusinesses;

    const visibleProducts =
      role === 'admin'
        ? db.products
        : role === 'business_owner' || role === 'business_staff'
          ? db.products.filter(
              (p) =>
                p.businessId === user.businessId ||
                (approvedIds.has(p.businessId) && p.status === 'published')
            )
          : publicProducts;

    const visibleOrders =
      role === 'admin'
        ? db.orders
        : role === 'business_owner' || role === 'business_staff'
          ? db.orders.filter((o) => o.businessId === user.businessId || o.customerId === user.id)
          : db.orders.filter((o) => o.customerId === user.id);

    const visibleInventory =
      role === 'admin'
        ? db.inventory
        : role === 'business_owner' || role === 'business_staff'
          ? db.inventory.filter((i) => i.businessId === user.businessId)
          : [];

    const visibleMovements =
      role === 'admin'
        ? db.movements
        : role === 'business_owner' || role === 'business_staff'
          ? db.movements.filter((m) => m.businessId === user.businessId)
          : [];

    const visibleCases =
      role === 'admin'
        ? db.supportCases
        : db.supportCases.filter((c) => c.customerId === user.id);

    const visibleAudit = role === 'admin' ? db.auditEvents : [];

    const visibleNotifications = db.notifications.filter(
      (n) => n.recipientId === user.id || (role === 'admin' && n.role === 'admin')
    );

    const visibleEnquiries =
      role === 'admin'
        ? db.enquiries
        : role === 'business_owner' || role === 'business_staff'
          ? db.enquiries.filter((e) => e.businessId === user.businessId || e.customerId === user.id)
          : db.enquiries.filter((e) => e.customerId === user.id);

    res.json({
      session: user,
      users: db.users,
      businesses: visibleBusinesses,
      products: visibleProducts,
      orders: visibleOrders,
      inventory: visibleInventory,
      movements: visibleMovements,
      supportCases: visibleCases,
      auditEvents: visibleAudit,
      notifications: visibleNotifications,
      enquiries: visibleEnquiries,
    });
  });

  // Customer: Create pre-order / ready-stock / made-to-order with idempotency & atomic capacity/stock reservation
  app.post('/api/orders', async (req, res) => {
    const { user } = getRequestContext(req);
    const {
      productId,
      quantity,
      fulfillmentMethod,
      slotId,
      paymentMode,
      idempotencyKey,
    } = req.body as {
      productId: string;
      quantity: number;
      fulfillmentMethod: 'pickup' | 'delivery';
      slotId?: string;
      paymentMode?: 'card' | 'pay_at_pickup';
      idempotencyKey?: string;
    };

    try {
      const result = await withDbTransaction((db) => {
        if (idempotencyKey) {
          const existing = db.orders.find(
            (o) => o.idempotencyKey === idempotencyKey && o.customerId === user.id
          );
          if (existing) {
            return { order: existing, deduplicated: true };
          }
        }

        const product = db.products.find((p) => p.id === productId);
        if (!product || product.status !== 'published') {
          throw { status: 400, message: 'This product is currently unavailable or paused.' };
        }

        const business = db.businesses.find((b) => b.id === product.businessId);
        if (!business || business.status !== 'approved') {
          throw { status: 400, message: 'This seller is not currently accepting orders.' };
        }

        if (!Number.isInteger(quantity) || quantity < 1 || quantity > product.maxQtyPerOrder) {
          throw {
            status: 400,
            message: `Quantity must be between 1 and ${product.maxQtyPerOrder} per order.`,
          };
        }

        if (!product.fulfillmentMethods.includes(fulfillmentMethod)) {
          throw {
            status: 400,
            message: `Selected fulfillment method (${fulfillmentMethod}) is not available for this item.`,
          };
        }

        let windowLabel = product.cutoffRule;
        let dueDateKey = 'sat';
        const chosenSlot = slotId
          ? product.slots.find((s) => s.id === slotId)
          : product.slots[0];

        if (chosenSlot) {
          if (chosenSlot.remaining < quantity) {
            throw {
              status: 409,
              message: `Only ${chosenSlot.remaining} slot(s) left for ${chosenSlot.dateLabel}. Please select another window.`,
            };
          }
          chosenSlot.remaining -= quantity;
          windowLabel = `${chosenSlot.dateLabel} (${chosenSlot.timeWindow})`;
          dueDateKey = chosenSlot.dateKey;
        }

        // Check and reserve finished goods inventory if ready-stock
        if (product.orderType === 'ready-stock') {
          const currentStock = product.stockOnHand ?? 0;
          if (currentStock < quantity) {
            throw {
              status: 409,
              message: `Insufficient ready stock (${currentStock} left).`,
            };
          }
          product.stockOnHand = currentStock - quantity;

          const invItem = db.inventory.find(
            (i) => i.businessId === business.id && i.linkedProductId === product.id
          );
          if (invItem) {
            if (invItem.onHand - invItem.reserved < quantity) {
              throw { status: 409, message: 'Finished stock already reserved by another customer.' };
            }
            invItem.reserved += quantity;
            invItem.lastUpdated = nowLabel();
            db.movements.unshift({
              id: `mov_${Date.now()}`,
              businessId: business.id,
              itemId: invItem.id,
              itemName: invItem.name,
              type: 'reservation',
              delta: -quantity,
              unit: invItem.unit,
              reason: `Order reservation`,
              actor: 'System',
              timestamp: nowLabel(),
            });
          }
        }

        const fee = fulfillmentMethod === 'delivery' ? product.deliveryFee : 0;
        const total = Number((product.price * quantity + fee).toFixed(2));
        const orderNumber = `ORD-${Math.floor(4830 + Math.random() * 5000)}`;
        const isPayNow = paymentMode !== 'pay_at_pickup';

        const newOrder: Order = {
          id: orderNumber,
          idempotencyKey,
          customerId: user.id,
          customerName: user.name,
          businessId: business.id,
          businessName: business.name,
          productId: product.id,
          productTitle: product.title,
          orderType: product.orderType,
          quantity,
          unitPrice: product.price,
          fulfillmentMethod,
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

        // Update linked movement orderId if created above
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
            message: `${quantity} × ${product.title} with ${business.name} for ${windowLabel}.`,
            orderId: orderNumber,
            timestamp: nowLabel(),
            read: false,
          },
          {
            id: `not_${Date.now()}_b`,
            recipientId: business.ownerUserId,
            role: 'business_owner',
            title: `New order #${orderNumber}`,
            message: `${user.name} ordered ${quantity} × ${product.title} (${windowLabel}).`,
            orderId: orderNumber,
            timestamp: nowLabel(),
            read: false,
          }
        );

        return { order: newOrder, deduplicated: false };
      });

      res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Could not create order' });
    }
  });

  // Customer: Approve seller-proposed change
  app.post('/api/orders/:id/approve-change', async (req, res) => {
    const { user } = getRequestContext(req);
    try {
      const updated = await withDbTransaction((db) => {
        const order = db.orders.find((o) => o.id === req.params.id);
        if (!order) throw { status: 404, message: 'Order not found' };
        if (order.customerId !== user.id && user.role !== 'admin') {
          logSecurityDenial(user, 'unauthorized order approval attempt', 'order', order.id, 'Customer mismatch');
          throw { status: 403, message: 'Forbidden' };
        }
        if (order.orderStatus !== 'change_requested') {
          throw { status: 400, message: 'No pending change proposal on this order.' };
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
      res.json({ order: updated });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Failed to approve change' });
    }
  });

  // Customer: Cancel order & release slot/stock
  app.post('/api/orders/:id/cancel', async (req, res) => {
    const { user } = getRequestContext(req);
    const { reason } = req.body as { reason?: string };
    try {
      const updated = await withDbTransaction((db) => {
        const order = db.orders.find((o) => o.id === req.params.id);
        if (!order) throw { status: 404, message: 'Order not found' };
        if (order.customerId !== user.id && user.role !== 'admin') {
          logSecurityDenial(user, 'unauthorized order cancel', 'order', order.id, 'Customer mismatch');
          throw { status: 403, message: 'Forbidden' };
        }
        if (!['submitted', 'accepted', 'change_requested'].includes(order.orderStatus)) {
          throw { status: 400, message: 'Orders already in preparation or fulfilled cannot be self-cancelled.' };
        }
        order.orderStatus = 'cancelled';
        if (order.paymentStatus === 'paid') {
          order.paymentStatus = 'refunded';
          order.refundAmount = order.totalAmount;
        }
        const product = db.products.find((p) => p.id === order.productId);
        if (product) {
          const slot = product.slots.find((s) => s.id === order.slotId);
          if (slot) slot.remaining = Math.min(slot.capacity, slot.remaining + order.quantity);
          if (product.orderType === 'ready-stock' && typeof product.stockOnHand === 'number') {
            product.stockOnHand += order.quantity;
          }
        }
        const invItem = db.inventory.find(
          (i) => i.businessId === order.businessId && i.linkedProductId === order.productId
        );
        if (invItem) {
          invItem.reserved = Math.max(0, invItem.reserved - order.quantity);
          db.movements.unshift({
            id: `mov_${Date.now()}`,
            businessId: order.businessId,
            itemId: invItem.id,
            itemName: invItem.name,
            type: 'release',
            delta: order.quantity,
            unit: invItem.unit,
            reason: `Cancelled #${order.id}`,
            orderId: order.id,
            actor: user.name,
            timestamp: nowLabel(),
          });
        }
        order.history.push({
          status: 'cancelled',
          actor: user.name,
          timestamp: nowLabel(),
          note: reason || 'Cancelled by customer',
        });
        return order;
      });
      res.json({ order: updated });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Could not cancel order' });
    }
  });

  // Customer: Custom Request / Quote Enquiry (FR-ORD-08)
  app.post('/api/enquiries', async (req, res) => {
    const { user } = getRequestContext(req);
    const { businessId, productId, productTitle, targetDate, quantity, notes } = req.body as {
      businessId: string;
      productId?: string;
      productTitle: string;
      targetDate: string;
      quantity: number;
      notes: string;
    };
    try {
      const enquiry = await withDbTransaction((db) => {
        const biz = db.businesses.find((b) => b.id === businessId);
        if (!biz || biz.status !== 'approved') {
          throw { status: 400, message: 'Seller not available for enquiries.' };
        }
        const item = {
          id: `ENQ-${Math.floor(100 + Math.random() * 900)}`,
          customerId: user.id,
          customerName: user.name,
          businessId: biz.id,
          businessName: biz.name,
          productId,
          productTitle: productTitle || 'Custom Order Request',
          targetDate,
          quantity: Math.max(1, Number(quantity) || 1),
          notes,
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
      res.status(201).json({ enquiry });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Failed to submit enquiry' });
    }
  });

  // Customer: Open support case
  app.post('/api/support-cases', async (req, res) => {
    const { user } = getRequestContext(req);
    const { orderId, title, description, requestedRefundAmount } = req.body as {
      orderId: string;
      title: string;
      description: string;
      requestedRefundAmount?: number;
    };
    try {
      const created = await withDbTransaction((db) => {
        const order = db.orders.find((o) => o.id === orderId);
        if (!order) throw { status: 404, message: 'Order not found' };
        if (order.customerId !== user.id && user.role !== 'admin') {
          throw { status: 403, message: 'Forbidden' };
        }
        const supportCase = {
          id: `CASE-${Math.floor(110 + Math.random() * 890)}`,
          orderId: order.id,
          businessId: order.businessId,
          businessName: order.businessName,
          customerId: user.id,
          customerName: user.name,
          title: title || `Support inquiry for #${order.id}`,
          description,
          status: 'Open' as const,
          requestedRefundAmount: Number(requestedRefundAmount) || 0,
          assignedOwner: 'S. Patel (Ops)',
          createdAt: nowLabel(),
        };
        db.supportCases.unshift(supportCase);
        return supportCase;
      });
      res.status(201).json({ supportCase: created });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Could not open case' });
    }
  });

  // Business Onboarding Application (FR-BIZ-01)
  app.post('/api/business-applications', async (req, res) => {
    const { user } = getRequestContext(req);
    const { name, category, specialty, location, address, ownerName, evidenceStatus } =
      req.body as {
        name: string;
        category: string;
        specialty: string;
        location: string;
        address: string;
        ownerName: string;
        evidenceStatus: string;
      };

    if (!name || !category || !location) {
      res.status(400).json({ error: 'Business name, category, and location are required.' });
      return;
    }

    try {
      const business = await withDbTransaction((db) => {
        const dup = db.businesses.find(
          (b) => b.name.trim().toLowerCase() === name.trim().toLowerCase()
        );
        if (dup) {
          throw { status: 409, message: 'A business application with this name already exists.' };
        }
        const newBiz: Business = {
          id: `biz_${Date.now()}`,
          name: name.trim(),
          category,
          specialty: specialty || category,
          location,
          address: address || `${location} Local District`,
          distanceKm: 1.6,
          ownerName: ownerName || user.name,
          ownerUserId: user.id,
          status: 'pending',
          evidenceStatus: evidenceStatus || 'Permit & ID Uploaded',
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
      res.status(201).json({ business });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Application failed' });
    }
  });

  // Business: Order Lifecycle Transition (FR-ORD-04, FR-ORD-05)
  app.post('/api/business/orders/:id/transition', async (req, res) => {
    const { user } = getRequestContext(req);
    if (!['business_owner', 'business_staff', 'admin'].includes(user.role)) {
      logSecurityDenial(user, 'unauthorized business order transition', 'order', req.params.id, 'Role violation');
      res.status(403).json({ error: 'Only authorized business members can update order states.' });
      return;
    }

    const { nextStatus, proposedWindow, proposedReason, reason } = req.body as {
      nextStatus: OrderStatus;
      proposedWindow?: string;
      proposedReason?: string;
      reason?: string;
    };

    try {
      const updated = await withDbTransaction((db) => {
        const order = db.orders.find((o) => o.id === req.params.id);
        if (!order) throw { status: 404, message: 'Order not found' };
        if (user.role !== 'admin' && order.businessId !== user.businessId) {
          logSecurityDenial(user, 'cross-tenant order access denied', 'order', order.id, 'Tenant boundary violation');
          throw { status: 403, message: 'Cross-tenant access denied.' };
        }

        const allowed = VALID_TRANSITIONS[order.orderStatus] || [];
        if (!allowed.includes(nextStatus)) {
          throw {
            status: 400,
            message: `Invalid state transition from "${order.orderStatus}" to "${nextStatus}".`,
          };
        }

        order.orderStatus = nextStatus;
        if (nextStatus === 'change_requested') {
          order.proposedWindow = proposedWindow || 'Sun, Dec 6 (10:00–13:00)';
          order.proposedReason =
            proposedReason || 'Preparation schedule adjusted by seller.';
        }

        if (nextStatus === 'rejected') {
          if (order.paymentStatus === 'paid') {
            order.paymentStatus = 'refunded';
            order.refundAmount = order.totalAmount;
          }
          const product = db.products.find((p) => p.id === order.productId);
          if (product) {
            const slot = product.slots.find((s) => s.id === order.slotId);
            if (slot) slot.remaining = Math.min(slot.capacity, slot.remaining + order.quantity);
          }
        }

        if (nextStatus === 'fulfilled') {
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
          status: nextStatus,
          actor: `${user.name} (${user.role === 'business_staff' ? 'Staff' : 'Owner'})`,
          timestamp: nowLabel(),
          note: reason || proposedReason,
        });

        db.notifications.unshift({
          id: `not_${Date.now()}`,
          recipientId: order.customerId,
          role: 'customer',
          title: `Order #${order.id} ${nextStatus.replace('_', ' ')}`,
          message:
            nextStatus === 'change_requested'
              ? `${order.businessName} proposed ${order.proposedWindow}. Please review.`
              : `Status updated to ${nextStatus} for ${order.productTitle}.`,
          orderId: order.id,
          timestamp: nowLabel(),
          read: false,
        });

        return order;
      });
      res.json({ order: updated });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Transition failed' });
    }
  });

  // Business Owner: Create or update product listing & capacity (FR-MKT-05, FR-MKT-06)
  app.post('/api/business/products', async (req, res) => {
    const { user } = getRequestContext(req);
    if (user.role !== 'business_owner' && user.role !== 'admin') {
      logSecurityDenial(user, 'staff attempted product creation', 'product', 'new', 'Requires owner role');
      res.status(403).json({ error: 'Only business owners can create or edit product catalogue.' });
      return;
    }

    const body = req.body as Partial<Product>;
    if (!body.title || !body.price || body.price <= 0) {
      res.status(400).json({ error: 'Valid product title and positive unit price are required.' });
      return;
    }

    try {
      const created = await withDbTransaction((db) => {
        const businessId = user.businessId || 'biz_hearth';
        const cap = Math.max(1, Number(body.dailyCapacityCap) || 10);
        const product: Product = {
          id: `prod_${Date.now()}`,
          businessId,
          title: body.title!.trim(),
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
      res.status(201).json({ product: created });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Could not create product' });
    }
  });

  app.patch('/api/business/products/:id', async (req, res) => {
    const { user } = getRequestContext(req);
    if (user.role !== 'business_owner' && user.role !== 'admin') {
      logSecurityDenial(user, 'unauthorized product edit', 'product', req.params.id, 'Requires owner role');
      res.status(403).json({ error: 'Only business owners can modify product settings.' });
      return;
    }

    const patch = req.body as Partial<Product>;
    try {
      const updated = await withDbTransaction((db) => {
        const product = db.products.find((p) => p.id === req.params.id);
        if (!product) throw { status: 404, message: 'Product not found' };
        if (user.role !== 'admin' && product.businessId !== user.businessId) {
          logSecurityDenial(user, 'cross-tenant product edit', 'product', product.id, 'Tenant violation');
          throw { status: 403, message: 'Cannot modify another business product.' };
        }

        if (patch.price !== undefined && (Number.isNaN(Number(patch.price)) || Number(patch.price) <= 0)) {
          throw { status: 400, message: 'Unit price must be greater than zero.' };
        }
        if (patch.dailyCapacityCap !== undefined && Number(patch.dailyCapacityCap) < 1) {
          throw { status: 400, message: 'Daily capacity cap must be at least 1.' };
        }
        if (patch.maxQtyPerOrder !== undefined && Number(patch.maxQtyPerOrder) < 1) {
          throw { status: 400, message: 'Max quantity per order must be at least 1.' };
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
      res.json({ product: updated });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Failed to update product' });
    }
  });

  // Business: Receive Stock, Log Wastage, or Add Raw Material (FR-INV-01..07)
  app.post('/api/business/inventory', async (req, res) => {
    const { user } = getRequestContext(req);
    if (!['business_owner', 'business_staff', 'admin'].includes(user.role)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const { name, category, onHand, threshold, unit, expiryDate } = req.body as {
      name: string;
      category: 'Raw Material' | 'Finished Goods';
      onHand: number;
      threshold: number;
      unit: string;
      expiryDate?: string;
    };
    if (!name || !unit || Number(onHand) < 0 || Number(threshold) < 0) {
      res.status(400).json({ error: 'Valid item name, explicit unit, and non-negative quantities are required.' });
      return;
    }

    try {
      const created = await withDbTransaction((db) => {
        const businessId = user.businessId || 'biz_hearth';
        const item: InventoryItem = {
          id: `inv_${Date.now()}`,
          businessId,
          name: name.trim(),
          category: category || 'Raw Material',
          onHand: Number(onHand),
          reserved: 0,
          threshold: Number(threshold),
          unit: unit.trim(),
          expiryDate,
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
      res.status(201).json({ item: created });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Could not add inventory item' });
    }
  });

  app.post('/api/business/inventory/:id/movement', async (req, res) => {
    const { user } = getRequestContext(req);
    if (!['business_owner', 'business_staff', 'admin'].includes(user.role)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const { type, quantity, reason } = req.body as {
      type: 'receipt' | 'wastage' | 'correction' | 'consumption';
      quantity: number;
      reason: string;
    };

    const absQty = Number(quantity);
    if (!absQty || absQty <= 0) {
      res.status(400).json({ error: 'Quantity must be greater than zero.' });
      return;
    }
    if (!reason || !reason.trim()) {
      res.status(400).json({ error: 'A clear reason is required for stock movements.' });
      return;
    }

    try {
      const result = await withDbTransaction((db) => {
        const item = db.inventory.find((i) => i.id === req.params.id);
        if (!item) throw { status: 404, message: 'Inventory item not found' };
        if (user.role !== 'admin' && item.businessId !== user.businessId) {
          logSecurityDenial(user, 'cross-tenant stock movement denied', 'inventory', item.id, 'Tenant violation');
          throw { status: 403, message: 'Cross-tenant access denied.' };
        }

        const delta = type === 'receipt' ? absQty : -absQty;
        const nextOnHand = Number((item.onHand + delta).toFixed(2));
        if (nextOnHand < 0) {
          throw {
            status: 400,
            message: `Stock cannot fall below zero (currently ${item.onHand} ${item.unit}).`,
          };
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
          type,
          delta,
          unit: item.unit,
          reason: reason.trim(),
          actor: user.role === 'business_staff' ? 'Staff' : 'Owner',
          timestamp: nowLabel(),
        };
        db.movements.unshift(movement);

        if (type === 'wastage' || type === 'correction') {
          db.auditEvents.unshift({
            id: `aud_${Date.now()}`,
            actor: `${user.name} (${user.role === 'business_staff' ? 'Staff' : 'Owner'})`,
            actorRole: user.role,
            action: `recorded ${type} on`,
            targetType: 'inventory',
            targetId: item.id,
            targetName: `${item.name} (${delta} ${item.unit})`,
            reason: reason.trim(),
            timestamp: nowLabel(),
          });
        }

        return { item, movement };
      });
      res.json(result);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Stock movement failed' });
    }
  });

  // Admin: Business Verification & Suspension Decisions (FR-BIZ-02, FR-ADM-02, FR-AUD-01)
  app.post('/api/admin/businesses/:id/decision', async (req, res) => {
    const { user } = getRequestContext(req);
    if (user.role !== 'admin') {
      logSecurityDenial(user, 'non-admin business verification attempt', 'business', req.params.id, 'RBAC denial');
      res.status(403).json({ error: 'Platform admin permission required.' });
      return;
    }

    const { decision, reason } = req.body as {
      decision: 'approved' | 'rejected' | 'info_requested' | 'suspended';
      reason: string;
    };

    if (!reason || !reason.trim()) {
      res.status(400).json({ error: 'An audit reason is required for verification and status decisions.' });
      return;
    }

    try {
      const updated = await withDbTransaction((db) => {
        const biz = db.businesses.find((b) => b.id === req.params.id);
        if (!biz) throw { status: 404, message: 'Business not found' };
        biz.status = decision;
        biz.statusReason = reason.trim();
        if (decision === 'approved') {
          biz.availabilityHighlight = 'Verified Open';
        }

        const actionVerb =
          decision === 'approved'
            ? 'approved business'
            : decision === 'rejected'
              ? 'rejected business'
              : decision === 'suspended'
                ? 'suspended business'
                : 'requested information from';

        db.auditEvents.unshift({
          id: `aud_${Date.now()}`,
          actor: `Admin (${user.name})`,
          actorRole: 'admin',
          action: actionVerb,
          targetType: 'business',
          targetId: biz.id,
          targetName: biz.name,
          reason: reason.trim(),
          timestamp: nowLabel(),
        });

        db.notifications.unshift({
          id: `not_${Date.now()}`,
          recipientId: biz.ownerUserId,
          role: 'business_owner',
          title: `Business status: ${decision.replace('_', ' ')}`,
          message: `${biz.name} updated by platform review — ${reason.trim()}`,
          timestamp: nowLabel(),
          read: false,
        });

        return biz;
      });
      res.json({ business: updated });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Decision failed' });
    }
  });

  // Admin: Resolve Support Case & Optional Refund (FR-ADM-04, FR-PAY-04, FR-AUD-01)
  app.post('/api/admin/support-cases/:id/resolve', async (req, res) => {
    const { user } = getRequestContext(req);
    if (user.role !== 'admin') {
      logSecurityDenial(user, 'non-admin refund/case resolution attempt', 'case', req.params.id, 'RBAC denial');
      res.status(403).json({ error: 'Platform admin permission required.' });
      return;
    }

    const { refundAmount, reason } = req.body as {
      refundAmount: number;
      reason: string;
    };

    if (!reason || !reason.trim()) {
      res.status(400).json({ error: 'Audit reason is required to resolve a support case or issue a refund.' });
      return;
    }

    try {
      const result = await withDbTransaction((db) => {
        const sc = db.supportCases.find((c) => c.id === req.params.id);
        if (!sc) throw { status: 404, message: 'Support case not found' };

        sc.status = 'Resolved';
        sc.resolutionNote = reason.trim();

        const order = db.orders.find((o) => o.id === sc.orderId);
        const amt = Math.max(0, Number(refundAmount) || 0);
        if (order && amt > 0) {
          if (amt > order.totalAmount) {
            throw { status: 400, message: 'Refund cannot exceed original order total.' };
          }
          order.refundAmount = amt;
          order.paymentStatus = amt >= order.totalAmount ? 'refunded' : 'partially_refunded';
          order.paymentMethodLabel =
            order.paymentStatus === 'refunded'
              ? `Refunded ($${amt.toFixed(2)})`
              : `Partially Refunded ($${amt.toFixed(2)})`;
          order.history.push({
            status: order.paymentStatus,
            actor: `Admin (${user.name})`,
            timestamp: nowLabel(),
            note: reason.trim(),
          });
        }

        db.auditEvents.unshift({
          id: `aud_${Date.now()}`,
          actor: `Finance Admin (${user.name})`,
          actorRole: 'admin',
          action: amt > 0 ? `issued $${amt.toFixed(2)} refund on` : 'resolved support case',
          targetType: amt > 0 ? 'payment' : 'case',
          targetId: amt > 0 ? sc.orderId : sc.id,
          targetName: amt > 0 ? `#${sc.orderId}` : `#${sc.id}`,
          reason: reason.trim(),
          timestamp: nowLabel(),
        });

        db.notifications.unshift({
          id: `not_${Date.now()}`,
          recipientId: sc.customerId,
          role: 'customer',
          title: `Case #${sc.id} resolved`,
          message:
            amt > 0
              ? `A refund of $${amt.toFixed(2)} was approved for #${sc.orderId}.`
              : `Support case #${sc.id} has been resolved: ${reason.trim()}`,
          orderId: sc.orderId,
          timestamp: nowLabel(),
          read: false,
        });

        return { supportCase: sc, order };
      });
      res.json(result);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; message?: string };
      res.status(apiErr.status || 500).json({ error: apiErr.message || 'Resolution failed' });
    }
  });

  // Mark notifications read
  app.post('/api/notifications/read', async (req, res) => {
    const { user } = getRequestContext(req);
    await withDbTransaction((db) => {
      db.notifications.forEach((n) => {
        if (n.recipientId === user.id || (user.role === 'admin' && n.role === 'admin')) {
          n.read = true;
        }
      });
    });
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartStock server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
