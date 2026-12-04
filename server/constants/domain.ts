import type {
  FulfillmentMethod,
  OrderStatus,
  OrderType,
  ProductStatus,
} from '../../src/types.ts';

export const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  submitted: ['accepted', 'rejected', 'change_requested', 'cancelled'],
  accepted: ['preparing', 'change_requested', 'cancelled'],
  change_requested: ['accepted', 'cancelled', 'rejected'],
  preparing: ['ready', 'cancelled'],
  ready: ['fulfilled', 'cancelled'],
  fulfilled: [],
  cancelled: [],
  rejected: [],
};

export const SELF_CANCELLABLE_STATUSES: OrderStatus[] = [
  'submitted',
  'accepted',
  'change_requested',
];

export const ORDER_STATUSES: OrderStatus[] = [
  'submitted',
  'accepted',
  'change_requested',
  'preparing',
  'ready',
  'fulfilled',
  'cancelled',
  'rejected',
];

export const FULFILLMENT_METHODS: FulfillmentMethod[] = ['pickup', 'delivery'];
export const ORDER_TYPES: OrderType[] = ['pre-order', 'ready-stock', 'made-to-order', 'custom'];
export const PRODUCT_STATUSES: ProductStatus[] = ['published', 'paused', 'archived', 'draft'];
export const BUSINESS_DECISIONS = ['approved', 'rejected', 'info_requested', 'suspended'] as const;
export const INVENTORY_CATEGORIES = ['Raw Material', 'Finished Goods'] as const;
export const MOVEMENT_TYPES = ['receipt', 'wastage', 'correction', 'consumption'] as const;

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
