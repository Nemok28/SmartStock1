import type {
  AuditEvent,
  Business,
  CustomEnquiry,
  InventoryItem,
  NotificationItem,
  Order,
  OrderStatus,
  Product,
  StockMovement,
  SupportCase,
  UserSession,
} from './types.ts';

export interface BootstrapPayload {
  session: UserSession;
  users: UserSession[];
  businesses: Business[];
  products: Product[];
  orders: Order[];
  inventory: InventoryItem[];
  movements: StockMovement[];
  supportCases: SupportCase[];
  auditEvents: AuditEvent[];
  notifications: NotificationItem[];
  enquiries: CustomEnquiry[];
}

async function apiFetch<T>(
  url: string,
  userId: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': userId,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: (userId: string) => apiFetch<BootstrapPayload>('/api/bootstrap', userId),

  createOrder: (
    userId: string,
    payload: {
      productId: string;
      quantity: number;
      fulfillmentMethod: 'pickup' | 'delivery';
      slotId?: string;
      paymentMode: 'card' | 'pay_at_pickup';
      idempotencyKey: string;
    }
  ) =>
    apiFetch<{ order: Order; deduplicated: boolean }>('/api/orders', userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  approveOrderChange: (userId: string, orderId: string) =>
    apiFetch<{ order: Order }>(`/api/orders/${orderId}/approve-change`, userId, {
      method: 'POST',
    }),

  cancelOrder: (userId: string, orderId: string, reason?: string) =>
    apiFetch<{ order: Order }>(`/api/orders/${orderId}/cancel`, userId, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  submitEnquiry: (
    userId: string,
    payload: {
      businessId: string;
      productId?: string;
      productTitle: string;
      targetDate: string;
      quantity: number;
      notes: string;
    }
  ) =>
    apiFetch<{ enquiry: CustomEnquiry }>('/api/enquiries', userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  openSupportCase: (
    userId: string,
    payload: {
      orderId: string;
      title: string;
      description: string;
      requestedRefundAmount?: number;
    }
  ) =>
    apiFetch<{ supportCase: SupportCase }>('/api/support-cases', userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitBusinessApplication: (
    userId: string,
    payload: {
      name: string;
      category: string;
      specialty: string;
      location: string;
      address: string;
      ownerName: string;
      evidenceStatus: string;
    }
  ) =>
    apiFetch<{ business: Business }>('/api/business-applications', userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  transitionBusinessOrder: (
    userId: string,
    orderId: string,
    payload: {
      nextStatus: OrderStatus;
      proposedWindow?: string;
      proposedReason?: string;
      reason?: string;
    }
  ) =>
    apiFetch<{ order: Order }>(`/api/business/orders/${orderId}/transition`, userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createProduct: (userId: string, payload: Partial<Product>) =>
    apiFetch<{ product: Product }>('/api/business/products', userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (userId: string, productId: string, payload: Partial<Product>) =>
    apiFetch<{ product: Product }>(`/api/business/products/${productId}`, userId, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createInventoryItem: (
    userId: string,
    payload: {
      name: string;
      category: 'Raw Material' | 'Finished Goods';
      onHand: number;
      threshold: number;
      unit: string;
      expiryDate?: string;
    }
  ) =>
    apiFetch<{ item: InventoryItem }>('/api/business/inventory', userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordStockMovement: (
    userId: string,
    itemId: string,
    payload: {
      type: 'receipt' | 'wastage' | 'correction' | 'consumption';
      quantity: number;
      reason: string;
    }
  ) =>
    apiFetch<{ item: InventoryItem; movement: StockMovement }>(
      `/api/business/inventory/${itemId}/movement`,
      userId,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  adminBusinessDecision: (
    userId: string,
    businessId: string,
    payload: {
      decision: 'approved' | 'rejected' | 'info_requested' | 'suspended';
      reason: string;
    }
  ) =>
    apiFetch<{ business: Business }>(`/api/admin/businesses/${businessId}/decision`, userId, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminResolveSupportCase: (
    userId: string,
    caseId: string,
    payload: {
      refundAmount: number;
      reason: string;
    }
  ) =>
    apiFetch<{ supportCase: SupportCase; order?: Order }>(
      `/api/admin/support-cases/${caseId}/resolve`,
      userId,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  markNotificationsRead: (userId: string) =>
    apiFetch<{ ok: boolean }>('/api/notifications/read', userId, { method: 'POST' }),
};
