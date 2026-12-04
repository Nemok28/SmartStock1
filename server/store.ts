import { getRepository } from './config/database.ts';
import type { SmartStockStore } from './repositories/types.ts';
export { nowLabel } from './utils/time.ts';

export async function readDb(): Promise<SmartStockStore> {
  const repo = await getRepository();
  return repo.readSnapshot();
}

export async function withDbTransaction<T>(fn: (db: SmartStockStore) => T | Promise<T>): Promise<T> {
  const repo = await getRepository();
  return repo.withTransaction(fn);
}
