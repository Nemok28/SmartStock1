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
  UserSession,
} from '../../src/types.ts';

export interface StoredUser extends UserSession {
  passwordHash?: string;
  resetTokenHash?: string;
  resetTokenExpiresAt?: number;
  status?: 'active' | 'suspended';
}

export interface SmartStockStore {
  users: StoredUser[];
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

export interface DataStoreRepository {
  readonly mode: 'mongodb' | 'json';
  init(): Promise<void>;
  readSnapshot(): Promise<SmartStockStore>;
  withTransaction<T>(fn: (db: SmartStockStore) => T | Promise<T>): Promise<T>;
  appendAuditEvent(event: AuditEvent): Promise<void>;
}

export function sanitizeUser(user: StoredUser): UserSession {
  return {
    id: user.id,
    name: user.name,
    initials: user.initials,
    email: user.email,
    role: user.role,
    ...(user.businessId ? { businessId: user.businessId } : {}),
  };
}
