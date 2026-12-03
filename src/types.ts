export type UserRole = 'customer' | 'business_owner' | 'business_staff' | 'admin';

export type BusinessStatus = 'pending' | 'approved' | 'info_requested' | 'rejected' | 'suspended';

export type OrderType = 'pre-order' | 'ready-stock' | 'made-to-order' | 'custom';

export type FulfillmentMethod = 'pickup' | 'delivery';

export type OrderStatus =
  | 'submitted'
  | 'accepted'
  | 'change_requested'
  | 'preparing'
  | 'ready'
  | 'fulfilled'
  | 'cancelled'
  | 'rejected';

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'pay_at_pickup'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export type ProductStatus = 'published' | 'paused' | 'archived' | 'draft';

export type StockMovementType =
  | 'receipt'
  | 'reservation'
  | 'consumption'
  | 'release'
  | 'wastage'
  | 'correction';

export interface UserSession {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: UserRole;
  businessId?: string;
}

export interface CapacitySlot {
  id: string;
  dateKey: string;
  dateLabel: string;
  timeWindow: string;
  cutoffLabel: string;
  capacity: number;
  remaining: number;
}

export interface Business {
  id: string;
  name: string;
  category: string;
  specialty: string;
  location: string;
  address: string;
  distanceKm: number;
  ownerName: string;
  ownerUserId: string;
  status: BusinessStatus;
  evidenceStatus: string;
  submittedAt: string;
  fulfillmentMethods: FulfillmentMethod[];
  cutoffSummary: string;
  availabilityHighlight: string;
  primaryActionLabel: string;
  primaryOrderTypeBadge: string;
  imageUrl: string;
  dateWindows: string[];
  cancellationPolicy: string;
  statusReason?: string;
}

export interface Product {
  id: string;
  businessId: string;
  title: string;
  description: string;
  price: number;
  orderType: OrderType;
  status: ProductStatus;
  dailyCapacityCap: number;
  maxQtyPerOrder: number;
  leadTimeHours: number;
  cutoffRule: string;
  fulfillmentMethods: FulfillmentMethod[];
  deliveryFee: number;
  stockOnHand?: number;
  imageUrl: string;
  slots: CapacitySlot[];
  cancellationPolicy: string;
}

export interface OrderHistoryEvent {
  status: string;
  actor: string;
  timestamp: string;
  note?: string;
}

export interface Order {
  id: string;
  idempotencyKey?: string;
  customerId: string;
  customerName: string;
  businessId: string;
  businessName: string;
  productId: string;
  productTitle: string;
  orderType: OrderType;
  quantity: number;
  unitPrice: number;
  fulfillmentMethod: FulfillmentMethod;
  fulfillmentFee: number;
  totalAmount: number;
  slotId?: string;
  windowLabel: string;
  dueDateKey: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethodLabel: string;
  refundAmount?: number;
  proposedWindow?: string;
  proposedReason?: string;
  cancellationEligible: boolean;
  cancellationNote: string;
  pickupAddress: string;
  createdAt: string;
  history: OrderHistoryEvent[];
}

export interface InventoryItem {
  id: string;
  businessId: string;
  name: string;
  category: 'Raw Material' | 'Finished Goods';
  linkedProductId?: string;
  onHand: number;
  reserved: number;
  threshold: number;
  unit: string;
  expiryDate?: string;
  lastUpdated: string;
}

export interface StockMovement {
  id: string;
  businessId: string;
  itemId: string;
  itemName: string;
  type: StockMovementType;
  delta: number;
  unit: string;
  reason: string;
  orderId?: string;
  actor: string;
  timestamp: string;
}

export interface SupportCase {
  id: string;
  orderId: string;
  businessId: string;
  businessName: string;
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Refund Escalated' | 'Resolved';
  requestedRefundAmount: number;
  assignedOwner: string;
  createdAt: string;
  resolutionNote?: string;
}

export interface AuditEvent {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  targetType: 'business' | 'order' | 'payment' | 'inventory' | 'product' | 'case' | 'auth';
  targetId: string;
  targetName: string;
  reason: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  role: UserRole;
  title: string;
  message: string;
  orderId?: string;
  timestamp: string;
  read: boolean;
}

export interface CustomEnquiry {
  id: string;
  customerId: string;
  customerName: string;
  businessId: string;
  businessName: string;
  productId?: string;
  productTitle: string;
  targetDate: string;
  quantity: number;
  notes: string;
  status: 'Submitted' | 'Quoted' | 'Converted' | 'Declined';
  quotedPrice?: number;
  createdAt: string;
}

export interface SmartStockDB {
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
