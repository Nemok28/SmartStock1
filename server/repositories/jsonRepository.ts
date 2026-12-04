import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AuditEvent } from '../../src/types.ts';
import { createSeedData } from '../seed.ts';
import type { DataStoreRepository, SmartStockStore } from './types.ts';

function defaultDbPath(): string {
  const dataDir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'smartstock-data')
    : path.resolve(process.cwd(), 'data');
  return path.join(dataDir, 'smartstock.json');
}

export class JsonRepository implements DataStoreRepository {
  readonly mode = 'json' as const;
  private readonly dbPath: string;
  private lockChain: Promise<unknown> = Promise.resolve();

  constructor(dbPath = defaultDbPath()) {
    this.dbPath = dbPath;
  }

  private ensureDbFile(): SmartStockStore {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.dbPath)) {
      const seed: SmartStockStore = createSeedData();
      fs.writeFileSync(this.dbPath, JSON.stringify(seed, null, 2), 'utf-8');
      return seed;
    }
    const raw = fs.readFileSync(this.dbPath, 'utf-8');
    return JSON.parse(raw) as SmartStockStore;
  }

  private writeDb(db: SmartStockStore): void {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  async init(): Promise<void> {
    this.ensureDbFile();
  }

  async readSnapshot(): Promise<SmartStockStore> {
    return this.ensureDbFile();
  }

  async withTransaction<T>(fn: (db: SmartStockStore) => T | Promise<T>): Promise<T> {
    const run = this.lockChain.then(async () => {
      const db = this.ensureDbFile();
      const result = await fn(db);
      this.writeDb(db);
      return result;
    });
    this.lockChain = run.catch(() => undefined);
    return run;
  }

  async appendAuditEvent(event: AuditEvent): Promise<void> {
    await this.withTransaction((db) => {
      db.auditEvents.unshift(event);
    });
  }
}
