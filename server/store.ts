import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SmartStockDB } from '../src/types.ts';
import { createSeedData } from './seed.ts';

// Vercel serverless deployments have a read-only project root; use /tmp there.
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smartstock-data')
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'smartstock.json');

let lockChain: Promise<unknown> = Promise.resolve();

function ensureDbFile(): SmartStockDB {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw) as SmartStockDB;
}

export function readDb(): SmartStockDB {
  return ensureDbFile();
}

export function writeDb(db: SmartStockDB): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

export async function withDbTransaction<T>(fn: (db: SmartStockDB) => T | Promise<T>): Promise<T> {
  const run = lockChain.then(async () => {
    const db = readDb();
    const result = await fn(db);
    writeDb(db);
    return result;
  });
  lockChain = run.catch(() => undefined);
  return run;
}

export function nowLabel(): string {
  const d = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${months[d.getMonth()]} ${d.getDate()}, ${hh}:${mm}`;
}
