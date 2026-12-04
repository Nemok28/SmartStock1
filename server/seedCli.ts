import mongoose from 'mongoose';
import { initializeRepository } from './config/database.ts';
import { IMAGE_ASSETS, resolveSeedImageUrl } from './seed.ts';
import { hashPassword } from './utils/crypto.ts';

async function runSeed() {
  const repo = await initializeRepository();

  const summary = await repo.withTransaction((db) => {
    const demoHash = hashPassword('SmartStock123!');
    let updatedUsers = 0;
    for (const u of db.users) {
      if (!u.passwordHash && ['usr_cust_1', 'usr_biz_1', 'usr_staff_1', 'usr_adm_1'].includes(u.id)) {
        u.passwordHash = demoHash;
        updatedUsers += 1;
      }
    }

    let updatedImages = 0;
    for (const b of db.businesses) {
      const next = resolveSeedImageUrl(b.id, b.imageUrl);
      if (next !== b.imageUrl) {
        b.imageUrl = next;
        updatedImages += 1;
      } else if (b.id === 'biz_oakwood' && b.imageUrl === IMAGE_ASSETS.hearthCrumb) {
        b.imageUrl = IMAGE_ASSETS.oakwoodRoasters;
        updatedImages += 1;
      }
    }
    for (const p of db.products) {
      const next = resolveSeedImageUrl(p.id, p.imageUrl);
      if (next !== p.imageUrl) {
        p.imageUrl = next;
        updatedImages += 1;
      }
    }

    return {
      mode: repo.mode,
      users: db.users.length,
      businesses: db.businesses.length,
      products: db.products.length,
      updatedUsers,
      updatedImages,
    };
  });

  console.log('SmartStock seed complete:', JSON.stringify(summary));
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exit(1);
});
