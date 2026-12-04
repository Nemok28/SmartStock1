import mongoose from 'mongoose';
import type { AuditEvent } from '../../src/types.ts';
import {
  AuditEventModel,
  BusinessModel,
  CustomEnquiryModel,
  InventoryItemModel,
  NotificationModel,
  OrderModel,
  ProductModel,
  StockMovementModel,
  SupportCaseModel,
  UserModel,
} from '../models/schemas.ts';
import { createSeedData } from '../seed.ts';
import type { DataStoreRepository, SmartStockStore } from './types.ts';

type CollectionKey = keyof SmartStockStore;

interface HasId {
  id: string;
}

async function syncCollection<T extends HasId>(
  model: mongoose.Model<T>,
  before: T[],
  after: T[]
): Promise<void> {
  const beforeMap = new Map(before.map((item) => [item.id, JSON.stringify(item)]));
  const afterIds = new Set(after.map((item) => item.id));
  const writes: Promise<unknown>[] = [];

  for (const item of after) {
    const prevJson = beforeMap.get(item.id);
    const nextJson = JSON.stringify(item);
    if (prevJson !== nextJson) {
      writes.push(model.replaceOne({ id: item.id }, item, { upsert: true }));
    }
  }

  const deletedIds: string[] = [];
  for (const prev of before) {
    if (!afterIds.has(prev.id)) {
      deletedIds.push(prev.id);
    }
  }
  if (deletedIds.length > 0) {
    writes.push(model.deleteMany({ id: { $in: deletedIds } }));
  }

  if (writes.length > 0) {
    await Promise.all(writes);
  }
}

export class MongoRepository implements DataStoreRepository {
  readonly mode = 'mongodb' as const;
  private lockChain: Promise<unknown> = Promise.resolve();
  private seeded = false;

  async init(): Promise<void> {
    if (this.seeded) return;
    const count = await UserModel.countDocuments();
    if (count === 0) {
      const seed = createSeedData();
      await Promise.all([
        seed.users.length ? UserModel.insertMany(seed.users) : Promise.resolve(),
        seed.businesses.length ? BusinessModel.insertMany(seed.businesses) : Promise.resolve(),
        seed.products.length ? ProductModel.insertMany(seed.products) : Promise.resolve(),
        seed.orders.length ? OrderModel.insertMany(seed.orders) : Promise.resolve(),
        seed.inventory.length ? InventoryItemModel.insertMany(seed.inventory) : Promise.resolve(),
        seed.movements.length ? StockMovementModel.insertMany(seed.movements) : Promise.resolve(),
        seed.supportCases.length ? SupportCaseModel.insertMany(seed.supportCases) : Promise.resolve(),
        seed.auditEvents.length ? AuditEventModel.insertMany(seed.auditEvents) : Promise.resolve(),
        seed.notifications.length ? NotificationModel.insertMany(seed.notifications) : Promise.resolve(),
        seed.enquiries.length ? CustomEnquiryModel.insertMany(seed.enquiries) : Promise.resolve(),
      ]);
    }
    this.seeded = true;
  }

  async readSnapshot(): Promise<SmartStockStore> {
    await this.init();
    const [
      users,
      businesses,
      products,
      orders,
      inventory,
      movements,
      supportCases,
      auditEvents,
      notifications,
      enquiries,
    ] = await Promise.all([
      UserModel.find({}, { _id: 0 }).lean(),
      BusinessModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
      ProductModel.find({}, { _id: 0 }).lean(),
      OrderModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
      InventoryItemModel.find({}, { _id: 0 }).lean(),
      StockMovementModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
      SupportCaseModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
      AuditEventModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
      NotificationModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
      CustomEnquiryModel.find({}, { _id: 0 }).sort({ _id: -1 }).lean(),
    ]);

    return {
      users,
      businesses,
      products,
      orders,
      inventory,
      movements,
      supportCases,
      auditEvents,
      notifications,
      enquiries,
    };
  }

  async withTransaction<T>(fn: (db: SmartStockStore) => T | Promise<T>): Promise<T> {
    const run = this.lockChain.then(async () => {
      const before = await this.readSnapshot();
      const after = structuredClone(before);
      const result = await fn(after);

      const syncTasks: Array<[CollectionKey, Promise<void>]> = [
        ['users', syncCollection(UserModel, before.users, after.users)],
        ['businesses', syncCollection(BusinessModel, before.businesses, after.businesses)],
        ['products', syncCollection(ProductModel, before.products, after.products)],
        ['orders', syncCollection(OrderModel, before.orders, after.orders)],
        ['inventory', syncCollection(InventoryItemModel, before.inventory, after.inventory)],
        ['movements', syncCollection(StockMovementModel, before.movements, after.movements)],
        ['supportCases', syncCollection(SupportCaseModel, before.supportCases, after.supportCases)],
        ['auditEvents', syncCollection(AuditEventModel, before.auditEvents, after.auditEvents)],
        ['notifications', syncCollection(NotificationModel, before.notifications, after.notifications)],
        ['enquiries', syncCollection(CustomEnquiryModel, before.enquiries, after.enquiries)],
      ];

      await Promise.all(syncTasks.map(([, p]) => p));
      return result;
    });
    this.lockChain = run.catch(() => undefined);
    return run;
  }

  async appendAuditEvent(event: AuditEvent): Promise<void> {
    await this.init();
    await AuditEventModel.create(event);
  }
}
