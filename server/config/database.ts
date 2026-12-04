import mongoose from 'mongoose';
import { getEnvConfig } from './env.ts';
import { logger } from './logger.ts';
import { JsonRepository } from '../repositories/jsonRepository.ts';
import { MongoRepository } from '../repositories/mongoRepository.ts';
import type { DataStoreRepository } from '../repositories/types.ts';

let activeRepository: DataStoreRepository | null = null;
let initPromise: Promise<DataStoreRepository> | null = null;

export async function initializeRepository(customJsonPath?: string): Promise<DataStoreRepository> {
  if (customJsonPath) {
    const repo = new JsonRepository(customJsonPath);
    await repo.init();
    activeRepository = repo;
    return repo;
  }

  if (activeRepository) {
    return activeRepository;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const { mongodbUri } = getEnvConfig();
    if (mongodbUri) {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 5000 });
      }
      const mongoRepo = new MongoRepository();
      await mongoRepo.init();
      activeRepository = mongoRepo;
      logger.info('Connected to MongoDB repository');
      return mongoRepo;
    }

    const jsonRepo = new JsonRepository();
    await jsonRepo.init();
    activeRepository = jsonRepo;
    logger.info('Using JSON file repository fallback (MONGODB_URI not set)');
    return jsonRepo;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

export function setRepositoryForTests(repo: DataStoreRepository | null): void {
  activeRepository = repo;
  initPromise = null;
}

export async function getRepository(): Promise<DataStoreRepository> {
  if (activeRepository) return activeRepository;
  return initializeRepository();
}
