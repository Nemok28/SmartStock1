import type {
  FulfillmentMethod,
  OrderStatus,
  OrderType,
  ProductStatus,
} from '../../src/types.ts';
import {
  BUSINESS_DECISIONS,
  FULFILLMENT_METHODS,
  INVENTORY_CATEGORIES,
  MOVEMENT_TYPES,
  ORDER_STATUSES,
  ORDER_TYPES,
  PRODUCT_STATUSES,
} from '../constants/domain.ts';
import type { FieldError } from '../middlewares/errorHandler.ts';
import type { BodyValidator } from '../middlewares/validate.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asRecord(input: unknown): Record<string, unknown> | null {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : null;
}

function readString(
  obj: Record<string, unknown>,
  field: string,
  options: { required?: boolean; min?: number; max?: number; errors: FieldError[] }
): string | undefined {
  const val = obj[field];
  if (val === undefined || val === null || val === '') {
    if (options.required) {
      options.errors.push({ field, message: `${field} is required.` });
    }
    return undefined;
  }
  if (typeof val !== 'string') {
    options.errors.push({ field, message: `${field} must be a string.` });
    return undefined;
  }
  const trimmed = val.trim();
  if (options.required && trimmed.length === 0) {
    options.errors.push({ field, message: `${field} cannot be blank.` });
    return undefined;
  }
  if (options.min !== undefined && trimmed.length < options.min) {
    options.errors.push({ field, message: `${field} must be at least ${options.min} characters.` });
  }
  if (options.max !== undefined && trimmed.length > options.max) {
    options.errors.push({ field, message: `${field} must be at most ${options.max} characters.` });
  }
  return trimmed;
}

function readNumber(
  obj: Record<string, unknown>,
  field: string,
  options: { required?: boolean; min?: number; integer?: boolean; gt?: number; errors: FieldError[] }
): number | undefined {
  const raw = obj[field];
  if (raw === undefined || raw === null || raw === '') {
    if (options.required) {
      options.errors.push({ field, message: `${field} is required.` });
    }
    return undefined;
  }
  const num = Number(raw);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    options.errors.push({ field, message: `${field} must be a valid number.` });
    return undefined;
  }
  if (options.integer && !Number.isInteger(num)) {
    options.errors.push({ field, message: `${field} must be an integer.` });
  }
  if (options.min !== undefined && num < options.min) {
    options.errors.push({ field, message: `${field} must be at least ${options.min}.` });
  }
  if (options.gt !== undefined && num <= options.gt) {
    options.errors.push({ field, message: `${field} must be greater than ${options.gt}.` });
  }
  return num;
}

export const validateRegister: BodyValidator<{
  name: string;
  email: string;
  password: string;
  role: 'customer' | 'business_owner';
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const name = readString(obj, 'name', { required: true, min: 2, max: 80, errors });
  const email = readString(obj, 'email', { required: true, max: 120, errors })?.toLowerCase();
  if (email && !EMAIL_RE.test(email)) {
    errors.push({ field: 'email', message: 'Valid email address is required.' });
  }
  const password = readString(obj, 'password', { required: true, min: 8, max: 128, errors });
  const rawRole = obj.role === undefined ? 'customer' : obj.role;
  if (rawRole !== 'customer' && rawRole !== 'business_owner') {
    errors.push({ field: 'role', message: 'Role must be customer or business_owner.' });
  }

  return errors.length
    ? { errors }
    : { data: { name: name!, email: email!, password: password!, role: rawRole as 'customer' | 'business_owner' }, errors };
};

export const validateLogin: BodyValidator<{ email: string; password: string }> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const email = readString(obj, 'email', { required: true, errors })?.toLowerCase();
  const password = readString(obj, 'password', { required: true, errors });
  return errors.length ? { errors } : { data: { email: email!, password: password! }, errors };
};

export const validateRecover: BodyValidator<{ email: string }> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const email = readString(obj, 'email', { required: true, errors })?.toLowerCase();
  if (email && !EMAIL_RE.test(email)) {
    errors.push({ field: 'email', message: 'Valid email address is required.' });
  }
  return errors.length ? { errors } : { data: { email: email! }, errors };
};

export const validateResetPassword: BodyValidator<{ token: string; newPassword: string }> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const token = readString(obj, 'token', { required: true, errors });
  const newPassword = readString(obj, 'newPassword', { required: true, min: 8, max: 128, errors });
  return errors.length ? { errors } : { data: { token: token!, newPassword: newPassword! }, errors };
};

export const validateCreateOrder: BodyValidator<{
  productId: string;
  quantity: number;
  fulfillmentMethod: FulfillmentMethod;
  slotId?: string;
  paymentMode?: 'card' | 'pay_at_pickup';
  idempotencyKey?: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const productId = readString(obj, 'productId', { required: true, errors });
  const quantity = readNumber(obj, 'quantity', { required: true, integer: true, min: 1, errors });
  const fulfillmentMethod = readString(obj, 'fulfillmentMethod', { required: true, errors });
  if (fulfillmentMethod && !FULFILLMENT_METHODS.includes(fulfillmentMethod as FulfillmentMethod)) {
    errors.push({ field: 'fulfillmentMethod', message: 'fulfillmentMethod must be pickup or delivery.' });
  }
  const slotId = readString(obj, 'slotId', { errors });
  const paymentMode = readString(obj, 'paymentMode', { errors });
  if (paymentMode && paymentMode !== 'card' && paymentMode !== 'pay_at_pickup') {
    errors.push({ field: 'paymentMode', message: 'paymentMode must be card or pay_at_pickup.' });
  }
  const idempotencyKey = readString(obj, 'idempotencyKey', { max: 120, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          productId: productId!,
          quantity: quantity!,
          fulfillmentMethod: fulfillmentMethod as FulfillmentMethod,
          slotId,
          paymentMode: paymentMode as 'card' | 'pay_at_pickup' | undefined,
          idempotencyKey,
        },
        errors,
      };
};

export const validateCancelOrder: BodyValidator<{ reason?: string }> = (body) => {
  const errors: FieldError[] = [];
  const obj = body === undefined ? {} : asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };
  const reason = readString(obj, 'reason', { max: 500, errors });
  return errors.length ? { errors } : { data: { reason }, errors };
};

export const validateCreateEnquiry: BodyValidator<{
  businessId: string;
  productId?: string;
  productTitle: string;
  targetDate: string;
  quantity: number;
  notes: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const businessId = readString(obj, 'businessId', { required: true, errors });
  const productId = readString(obj, 'productId', { errors });
  const productTitle =
    readString(obj, 'productTitle', { max: 120, errors }) || 'Custom Order Request';
  const targetDate = readString(obj, 'targetDate', { required: true, max: 60, errors });
  const quantity = readNumber(obj, 'quantity', { integer: true, min: 1, errors }) ?? 1;
  const notes = readString(obj, 'notes', { required: true, max: 1000, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          businessId: businessId!,
          productId,
          productTitle,
          targetDate: targetDate!,
          quantity,
          notes: notes!,
        },
        errors,
      };
};

export const validateCreateSupportCase: BodyValidator<{
  orderId: string;
  title: string;
  description: string;
  requestedRefundAmount?: number;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const orderId = readString(obj, 'orderId', { required: true, errors });
  const title = readString(obj, 'title', { max: 120, errors }) || '';
  const description = readString(obj, 'description', { required: true, max: 1500, errors });
  const requestedRefundAmount = readNumber(obj, 'requestedRefundAmount', { min: 0, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          orderId: orderId!,
          title,
          description: description!,
          requestedRefundAmount,
        },
        errors,
      };
};

export const validateBusinessApplication: BodyValidator<{
  name: string;
  category: string;
  specialty?: string;
  location: string;
  address?: string;
  ownerName?: string;
  evidenceStatus?: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const name = readString(obj, 'name', { required: true, min: 2, max: 100, errors });
  const category = readString(obj, 'category', { required: true, max: 80, errors });
  const location = readString(obj, 'location', { required: true, max: 80, errors });
  const specialty = readString(obj, 'specialty', { max: 120, errors });
  const address = readString(obj, 'address', { max: 200, errors });
  const ownerName = readString(obj, 'ownerName', { max: 80, errors });
  const evidenceStatus = readString(obj, 'evidenceStatus', { max: 120, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          name: name!,
          category: category!,
          location: location!,
          specialty,
          address,
          ownerName,
          evidenceStatus,
        },
        errors,
      };
};

export const validateBusinessProfileUpdate: BodyValidator<{
  specialty?: string;
  location?: string;
  address?: string;
  cutoffSummary?: string;
  cancellationPolicy?: string;
  availabilityHighlight?: string;
  fulfillmentMethods?: FulfillmentMethod[];
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const specialty = readString(obj, 'specialty', { max: 120, errors });
  const location = readString(obj, 'location', { max: 80, errors });
  const address = readString(obj, 'address', { max: 200, errors });
  const cutoffSummary = readString(obj, 'cutoffSummary', { max: 120, errors });
  const cancellationPolicy = readString(obj, 'cancellationPolicy', { max: 300, errors });
  const availabilityHighlight = readString(obj, 'availabilityHighlight', { max: 80, errors });

  let fulfillmentMethods: FulfillmentMethod[] | undefined;
  if (obj.fulfillmentMethods !== undefined) {
    if (
      !Array.isArray(obj.fulfillmentMethods) ||
      obj.fulfillmentMethods.length === 0 ||
      obj.fulfillmentMethods.some((m) => !FULFILLMENT_METHODS.includes(m as FulfillmentMethod))
    ) {
      errors.push({
        field: 'fulfillmentMethods',
        message: 'fulfillmentMethods must be a non-empty array of pickup/delivery.',
      });
    } else {
      fulfillmentMethods = obj.fulfillmentMethods as FulfillmentMethod[];
    }
  }

  return errors.length
    ? { errors }
    : {
        data: {
          specialty,
          location,
          address,
          cutoffSummary,
          cancellationPolicy,
          availabilityHighlight,
          fulfillmentMethods,
        },
        errors,
      };
};

export const validateTransitionOrder: BodyValidator<{
  nextStatus: OrderStatus;
  proposedWindow?: string;
  proposedReason?: string;
  reason?: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const nextStatus = readString(obj, 'nextStatus', { required: true, errors });
  if (nextStatus && !ORDER_STATUSES.includes(nextStatus as OrderStatus)) {
    errors.push({ field: 'nextStatus', message: `Invalid order status "${nextStatus}".` });
  }
  const proposedWindow = readString(obj, 'proposedWindow', { max: 120, errors });
  const proposedReason = readString(obj, 'proposedReason', { max: 300, errors });
  const reason = readString(obj, 'reason', { max: 300, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          nextStatus: nextStatus as OrderStatus,
          proposedWindow,
          proposedReason,
          reason,
        },
        errors,
      };
};

export const validateCreateProduct: BodyValidator<{
  title: string;
  description?: string;
  price: number;
  orderType?: OrderType;
  dailyCapacityCap?: number;
  maxQtyPerOrder?: number;
  leadTimeHours?: number;
  cutoffRule?: string;
  fulfillmentMethods?: FulfillmentMethod[];
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const title = readString(obj, 'title', { required: true, min: 2, max: 120, errors });
  const description = readString(obj, 'description', { max: 1000, errors });
  const price = readNumber(obj, 'price', { required: true, gt: 0, errors });
  const orderType = readString(obj, 'orderType', { errors });
  if (orderType && !ORDER_TYPES.includes(orderType as OrderType)) {
    errors.push({ field: 'orderType', message: 'Invalid orderType.' });
  }
  const dailyCapacityCap = readNumber(obj, 'dailyCapacityCap', { integer: true, min: 1, errors });
  const maxQtyPerOrder = readNumber(obj, 'maxQtyPerOrder', { integer: true, min: 1, errors });
  const leadTimeHours = readNumber(obj, 'leadTimeHours', { min: 0, errors });
  const cutoffRule = readString(obj, 'cutoffRule', { max: 120, errors });

  let fulfillmentMethods: FulfillmentMethod[] | undefined;
  if (obj.fulfillmentMethods !== undefined) {
    if (
      !Array.isArray(obj.fulfillmentMethods) ||
      obj.fulfillmentMethods.length === 0 ||
      obj.fulfillmentMethods.some((m) => !FULFILLMENT_METHODS.includes(m as FulfillmentMethod))
    ) {
      errors.push({ field: 'fulfillmentMethods', message: 'Invalid fulfillmentMethods.' });
    } else {
      fulfillmentMethods = obj.fulfillmentMethods as FulfillmentMethod[];
    }
  }

  return errors.length
    ? { errors }
    : {
        data: {
          title: title!,
          description,
          price: price!,
          orderType: orderType as OrderType | undefined,
          dailyCapacityCap,
          maxQtyPerOrder,
          leadTimeHours,
          cutoffRule,
          fulfillmentMethods,
        },
        errors,
      };
};

export const validateUpdateProduct: BodyValidator<{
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
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const title = readString(obj, 'title', { min: 1, max: 120, errors });
  const description = readString(obj, 'description', { max: 1000, errors });
  const price = readNumber(obj, 'price', { gt: 0, errors });
  const orderType = readString(obj, 'orderType', { errors });
  if (orderType && !ORDER_TYPES.includes(orderType as OrderType)) {
    errors.push({ field: 'orderType', message: 'Invalid orderType.' });
  }
  const status = readString(obj, 'status', { errors });
  if (status && !PRODUCT_STATUSES.includes(status as ProductStatus)) {
    errors.push({ field: 'status', message: 'Invalid product status.' });
  }
  const dailyCapacityCap = readNumber(obj, 'dailyCapacityCap', { integer: true, min: 1, errors });
  const maxQtyPerOrder = readNumber(obj, 'maxQtyPerOrder', { integer: true, min: 1, errors });
  const leadTimeHours = readNumber(obj, 'leadTimeHours', { min: 0, errors });
  const cutoffRule = readString(obj, 'cutoffRule', { max: 120, errors });

  let fulfillmentMethods: FulfillmentMethod[] | undefined;
  if (obj.fulfillmentMethods !== undefined) {
    if (
      !Array.isArray(obj.fulfillmentMethods) ||
      obj.fulfillmentMethods.length === 0 ||
      obj.fulfillmentMethods.some((m) => !FULFILLMENT_METHODS.includes(m as FulfillmentMethod))
    ) {
      errors.push({ field: 'fulfillmentMethods', message: 'Invalid fulfillmentMethods.' });
    } else {
      fulfillmentMethods = obj.fulfillmentMethods as FulfillmentMethod[];
    }
  }

  return errors.length
    ? { errors }
    : {
        data: {
          title,
          description,
          price,
          orderType: orderType as OrderType | undefined,
          status: status as ProductStatus | undefined,
          dailyCapacityCap,
          maxQtyPerOrder,
          leadTimeHours,
          cutoffRule,
          fulfillmentMethods,
        },
        errors,
      };
};

export const validateCreateInventoryItem: BodyValidator<{
  name: string;
  category: 'Raw Material' | 'Finished Goods';
  onHand: number;
  threshold: number;
  unit: string;
  expiryDate?: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const name = readString(obj, 'name', { required: true, max: 120, errors });
  const category = readString(obj, 'category', { errors }) || 'Raw Material';
  if (!INVENTORY_CATEGORIES.includes(category as 'Raw Material' | 'Finished Goods')) {
    errors.push({ field: 'category', message: 'Invalid inventory category.' });
  }
  const onHand = readNumber(obj, 'onHand', { required: true, min: 0, errors });
  const threshold = readNumber(obj, 'threshold', { required: true, min: 0, errors });
  const unit = readString(obj, 'unit', { required: true, max: 30, errors });
  const expiryDate = readString(obj, 'expiryDate', { max: 40, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          name: name!,
          category: category as 'Raw Material' | 'Finished Goods',
          onHand: onHand!,
          threshold: threshold!,
          unit: unit!,
          expiryDate,
        },
        errors,
      };
};

export const validateRecordMovement: BodyValidator<{
  type: 'receipt' | 'wastage' | 'correction' | 'consumption';
  quantity: number;
  reason: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const type = readString(obj, 'type', { required: true, errors });
  if (type && !MOVEMENT_TYPES.includes(type as (typeof MOVEMENT_TYPES)[number])) {
    errors.push({ field: 'type', message: 'Invalid stock movement type.' });
  }
  const quantity = readNumber(obj, 'quantity', { required: true, gt: 0, errors });
  const reason = readString(obj, 'reason', { required: true, max: 300, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          type: type as 'receipt' | 'wastage' | 'correction' | 'consumption',
          quantity: quantity!,
          reason: reason!,
        },
        errors,
      };
};

export const validateBusinessDecision: BodyValidator<{
  decision: 'approved' | 'rejected' | 'info_requested' | 'suspended';
  reason: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const decision = readString(obj, 'decision', { required: true, errors });
  if (decision && !BUSINESS_DECISIONS.includes(decision as (typeof BUSINESS_DECISIONS)[number])) {
    errors.push({ field: 'decision', message: 'Invalid verification decision.' });
  }
  const reason = readString(obj, 'reason', { required: true, max: 500, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          decision: decision as 'approved' | 'rejected' | 'info_requested' | 'suspended',
          reason: reason!,
        },
        errors,
      };
};

export const validateResolveSupportCase: BodyValidator<{
  refundAmount: number;
  reason: string;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const refundAmount = readNumber(obj, 'refundAmount', { min: 0, errors }) ?? 0;
  const reason = readString(obj, 'reason', { required: true, max: 500, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          refundAmount,
          reason: reason!,
        },
        errors,
      };
};

export const validateEnquiryUpdate: BodyValidator<{
  status: 'Quoted' | 'Converted' | 'Declined';
  quotedPrice?: number;
}> = (body) => {
  const errors: FieldError[] = [];
  const obj = asRecord(body);
  if (!obj) return { errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] };

  const status = readString(obj, 'status', { required: true, errors });
  if (status && !['Quoted', 'Converted', 'Declined'].includes(status)) {
    errors.push({ field: 'status', message: 'status must be Quoted, Converted, or Declined.' });
  }
  const quotedPrice = readNumber(obj, 'quotedPrice', { gt: 0, errors });

  return errors.length
    ? { errors }
    : {
        data: {
          status: status as 'Quoted' | 'Converted' | 'Declined',
          quotedPrice,
        },
        errors,
      };
};

export function parsePagination(query: Record<string, unknown>): { page: number; limit: number } {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 100) : 20;
  return { page, limit };
}
