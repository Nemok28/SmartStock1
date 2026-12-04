import mongoose, { Schema } from 'mongoose';
import type {
  AuditEvent,
  Business,
  CustomEnquiry,
  InventoryItem,
  NotificationItem,
  Order,
  Product,
  StockMovement,
  SupportCase,
} from '../../src/types.ts';
import type { StoredUser } from '../repositories/types.ts';

const baseOpts = { versionKey: false, minimize: false } as const;

const UserSchema = new Schema<StoredUser>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    initials: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    role: { type: String, required: true, enum: ['customer', 'business_owner', 'business_staff', 'admin'] },
    businessId: { type: String },
    passwordHash: { type: String },
    resetTokenHash: { type: String },
    resetTokenExpiresAt: { type: Number },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  },
  baseOpts
);

const BusinessSchema = new Schema<Business>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    category: { type: String, required: true },
    specialty: { type: String, required: true },
    location: { type: String, required: true },
    address: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    ownerName: { type: String, required: true },
    ownerUserId: { type: String, required: true, index: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'info_requested', 'rejected', 'suspended'],
      index: true,
    },
    evidenceStatus: { type: String, required: true },
    submittedAt: { type: String, required: true },
    fulfillmentMethods: [{ type: String, enum: ['pickup', 'delivery'] }],
    cutoffSummary: { type: String, required: true },
    availabilityHighlight: { type: String, required: true },
    primaryActionLabel: { type: String, required: true },
    primaryOrderTypeBadge: { type: String, required: true },
    imageUrl: { type: String, required: true },
    dateWindows: [{ type: String }],
    cancellationPolicy: { type: String, required: true },
    statusReason: { type: String },
  },
  baseOpts
);

const CapacitySlotSchema = new Schema(
  {
    id: { type: String, required: true },
    dateKey: { type: String, required: true },
    dateLabel: { type: String, required: true },
    timeWindow: { type: String, required: true },
    cutoffLabel: { type: String, required: true },
    capacity: { type: Number, required: true },
    remaining: { type: Number, required: true },
  },
  { _id: false }
);

const ProductSchema = new Schema<Product>(
  {
    id: { type: String, required: true, unique: true, index: true },
    businessId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    orderType: { type: String, required: true, enum: ['pre-order', 'ready-stock', 'made-to-order', 'custom'] },
    status: { type: String, required: true, enum: ['published', 'paused', 'archived', 'draft'], index: true },
    dailyCapacityCap: { type: Number, required: true },
    maxQtyPerOrder: { type: Number, required: true },
    leadTimeHours: { type: Number, required: true },
    cutoffRule: { type: String, required: true },
    fulfillmentMethods: [{ type: String, enum: ['pickup', 'delivery'] }],
    deliveryFee: { type: Number, required: true },
    stockOnHand: { type: Number },
    imageUrl: { type: String, required: true },
    slots: [CapacitySlotSchema],
    cancellationPolicy: { type: String, required: true },
  },
  baseOpts
);

const OrderHistorySchema = new Schema(
  {
    status: { type: String, required: true },
    actor: { type: String, required: true },
    timestamp: { type: String, required: true },
    note: { type: String },
  },
  { _id: false }
);

const OrderSchema = new Schema<Order>(
  {
    id: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    businessId: { type: String, required: true, index: true },
    businessName: { type: String, required: true },
    productId: { type: String, required: true, index: true },
    productTitle: { type: String, required: true },
    orderType: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true },
    fulfillmentMethod: { type: String, required: true, enum: ['pickup', 'delivery'] },
    fulfillmentFee: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    slotId: { type: String },
    windowLabel: { type: String, required: true },
    dueDateKey: { type: String, required: true },
    orderStatus: { type: String, required: true, index: true },
    paymentStatus: { type: String, required: true },
    paymentMethodLabel: { type: String, required: true },
    refundAmount: { type: Number },
    proposedWindow: { type: String },
    proposedReason: { type: String },
    cancellationEligible: { type: Boolean, required: true },
    cancellationNote: { type: String, required: true },
    pickupAddress: { type: String, required: true },
    createdAt: { type: String, required: true },
    history: [OrderHistorySchema],
  },
  baseOpts
);
OrderSchema.index({ customerId: 1, idempotencyKey: 1 }, { sparse: true });

const InventoryItemSchema = new Schema<InventoryItem>(
  {
    id: { type: String, required: true, unique: true, index: true },
    businessId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    category: { type: String, required: true, enum: ['Raw Material', 'Finished Goods'] },
    linkedProductId: { type: String },
    onHand: { type: Number, required: true, min: 0 },
    reserved: { type: Number, required: true, min: 0 },
    threshold: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true },
    expiryDate: { type: String },
    lastUpdated: { type: String, required: true },
  },
  baseOpts
);

const StockMovementSchema = new Schema<StockMovement>(
  {
    id: { type: String, required: true, unique: true, index: true },
    businessId: { type: String, required: true, index: true },
    itemId: { type: String, required: true, index: true },
    itemName: { type: String, required: true },
    type: { type: String, required: true, enum: ['receipt', 'reservation', 'consumption', 'release', 'wastage', 'correction'] },
    delta: { type: Number, required: true },
    unit: { type: String, required: true },
    reason: { type: String, required: true },
    orderId: { type: String },
    actor: { type: String, required: true },
    timestamp: { type: String, required: true },
  },
  baseOpts
);

const SupportCaseSchema = new Schema<SupportCase>(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    businessId: { type: String, required: true, index: true },
    businessName: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    status: { type: String, required: true, enum: ['Open', 'In Progress', 'Refund Escalated', 'Resolved'] },
    requestedRefundAmount: { type: Number, required: true },
    assignedOwner: { type: String, required: true },
    createdAt: { type: String, required: true },
    resolutionNote: { type: String },
  },
  baseOpts
);

const AuditEventSchema = new Schema<AuditEvent>(
  {
    id: { type: String, required: true, unique: true, index: true },
    actor: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true, enum: ['business', 'order', 'payment', 'inventory', 'product', 'case', 'auth'] },
    targetId: { type: String, required: true },
    targetName: { type: String, required: true },
    reason: { type: String, required: true },
    timestamp: { type: String, required: true },
  },
  baseOpts
);

const NotificationSchema = new Schema<NotificationItem>(
  {
    id: { type: String, required: true, unique: true, index: true },
    recipientId: { type: String, required: true, index: true },
    role: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    orderId: { type: String },
    timestamp: { type: String, required: true },
    read: { type: Boolean, required: true },
  },
  baseOpts
);

const CustomEnquirySchema = new Schema<CustomEnquiry>(
  {
    id: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    businessId: { type: String, required: true, index: true },
    businessName: { type: String, required: true },
    productId: { type: String },
    productTitle: { type: String, required: true },
    targetDate: { type: String, required: true },
    quantity: { type: Number, required: true },
    notes: { type: String, required: true },
    status: { type: String, required: true, enum: ['Submitted', 'Quoted', 'Converted', 'Declined'] },
    quotedPrice: { type: Number },
    createdAt: { type: String, required: true },
  },
  baseOpts
);

function getOrCreateModel<T>(name: string, schema: Schema<T>, collection: string): mongoose.Model<T> {
  return (mongoose.models[name] as mongoose.Model<T> | undefined) || mongoose.model<T>(name, schema, collection);
}

export const UserModel = getOrCreateModel<StoredUser>('User', UserSchema, 'users');
export const BusinessModel = getOrCreateModel<Business>('Business', BusinessSchema, 'businesses');
export const ProductModel = getOrCreateModel<Product>('Product', ProductSchema, 'products');
export const OrderModel = getOrCreateModel<Order>('Order', OrderSchema, 'orders');
export const InventoryItemModel = getOrCreateModel<InventoryItem>('InventoryItem', InventoryItemSchema, 'inventory_items');
export const StockMovementModel = getOrCreateModel<StockMovement>('StockMovement', StockMovementSchema, 'stock_movements');
export const SupportCaseModel = getOrCreateModel<SupportCase>('SupportCase', SupportCaseSchema, 'support_cases');
export const AuditEventModel = getOrCreateModel<AuditEvent>('AuditEvent', AuditEventSchema, 'audit_events');
export const NotificationModel = getOrCreateModel<NotificationItem>('NotificationItem', NotificationSchema, 'notifications');
export const CustomEnquiryModel = getOrCreateModel<CustomEnquiry>('CustomEnquiry', CustomEnquirySchema, 'custom_enquiries');
