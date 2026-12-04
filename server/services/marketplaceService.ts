import type { FulfillmentMethod, OrderType } from '../../src/types.ts';
import { getRepository } from '../config/database.ts';
import { sanitizeUser, type StoredUser } from '../repositories/types.ts';
import { resolveSeedImageUrl } from '../seed.ts';

export const marketplaceService = {
  async searchMarketplace(filters: {
    q?: string;
    category?: string;
    orderType?: OrderType;
    fulfillment?: FulfillmentMethod;
    sort?: 'distance' | 'price_asc' | 'price_desc';
    page: number;
    limit: number;
  }) {
    const repo = await getRepository();
    const db = await repo.readSnapshot();

    let businesses = db.businesses
      .filter((b) => b.status === 'approved')
      .map((b) => ({ ...b, imageUrl: resolveSeedImageUrl(b.id, b.imageUrl) }));
    const q = filters.q?.toLowerCase();

    if (filters.category) {
      const cat = filters.category.toLowerCase();
      businesses = businesses.filter((b) => b.category.toLowerCase().includes(cat));
    }
    if (filters.fulfillment) {
      businesses = businesses.filter((b) => b.fulfillmentMethods.includes(filters.fulfillment!));
    }

    const approvedBizIds = new Set(businesses.map((b) => b.id));
    let products = db.products
      .filter((p) => approvedBizIds.has(p.businessId) && p.status === 'published')
      .map((p) => ({ ...p, imageUrl: resolveSeedImageUrl(p.id, p.imageUrl) }));

    if (filters.orderType) {
      products = products.filter((p) => p.orderType === filters.orderType);
    }
    if (filters.fulfillment) {
      products = products.filter((p) => p.fulfillmentMethods.includes(filters.fulfillment!));
    }
    if (q) {
      businesses = businesses.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.specialty.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          products.some(
            (p) =>
              p.businessId === b.id &&
              (p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
          )
      );
      const matchedBizIds = new Set(businesses.map((b) => b.id));
      products = products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          matchedBizIds.has(p.businessId)
      );
    }

    if (filters.sort === 'distance') {
      businesses = [...businesses].sort((a, b) => a.distanceKm - b.distanceKm);
    } else if (filters.sort === 'price_asc') {
      products = [...products].sort((a, b) => a.price - b.price);
    } else if (filters.sort === 'price_desc') {
      products = [...products].sort((a, b) => b.price - a.price);
    }

    const offset = (filters.page - 1) * filters.limit;
    return {
      businesses: businesses.slice(offset, offset + filters.limit),
      products: products.slice(offset, offset + filters.limit),
      meta: {
        totalBusinesses: businesses.length,
        totalProducts: products.length,
        page: filters.page,
        limit: filters.limit,
      },
    };
  },

  async getBootstrap(user: StoredUser) {
    const repo = await getRepository();
    const db = await repo.readSnapshot();
    const role = user.role;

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

    return {
      session: sanitizeUser(user),
      users: db.users.map(sanitizeUser),
      businesses: visibleBusinesses.map((b) => ({
        ...b,
        imageUrl: resolveSeedImageUrl(b.id, b.imageUrl),
      })),
      products: visibleProducts.map((p) => ({
        ...p,
        imageUrl: resolveSeedImageUrl(p.id, p.imageUrl),
      })),
      orders: visibleOrders,
      inventory: visibleInventory,
      movements: visibleMovements,
      supportCases: visibleCases,
      auditEvents: visibleAudit,
      notifications: visibleNotifications,
      enquiries: visibleEnquiries,
    };
  },

  async markNotificationsRead(user: StoredUser) {
    const repo = await getRepository();
    await repo.withTransaction((db) => {
      db.notifications.forEach((n) => {
        if (n.recipientId === user.id || (user.role === 'admin' && n.role === 'admin')) {
          n.read = true;
        }
      });
    });
    return { ok: true };
  },
};
