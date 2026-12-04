import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';
import type express from 'express';
import { createApiApp } from '../../server/app.ts';
import { initializeRepository, setRepositoryForTests } from '../../server/config/database.ts';

let tempDir = '';
let app: express.Express;

async function requestApp(
  method: string,
  url: string,
  options: { headers?: Record<string, string>; body?: unknown } = {}
): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const sock = new Socket();
    const req = new IncomingMessage(sock);
    req.method = method;
    req.url = url;
    (req as IncomingMessage & { originalUrl?: string }).originalUrl = url;

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers || {})) {
      headers[k.toLowerCase()] = v;
    }

    let rawBody = '';
    if (options.body !== undefined) {
      rawBody = JSON.stringify(options.body);
      headers['content-type'] = 'application/json';
      headers['content-length'] = String(Buffer.byteLength(rawBody));
    }
    req.headers = headers;

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    res.write = (chunk: unknown) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk?: unknown) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const text = Buffer.concat(chunks).toString('utf8');
      let json: Record<string, unknown> = {};
      try {
        json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        json = { raw: text };
      }
      resolve({ status: res.statusCode, json });
      return res;
    };

    const dispatch = app as unknown as (
      rq: IncomingMessage,
      rs: ServerResponse,
      next: (err?: unknown) => void
    ) => void;
    dispatch(req, res, (err?: unknown) => {
      if (err) reject(err);
      else resolve({ status: 404, json: {} });
    });

    if (rawBody) {
      req.push(rawBody);
    }
    req.push(null);
  });
}

beforeEach(async () => {
  process.env.NODE_ENV = 'test';
  process.env.DEMO_AUTH_MODE = 'true';
  process.env.JWT_SECRET = 'integration-test-secret';
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartstock-test-'));
  await initializeRepository(path.join(tempDir, 'db.json'));
  app = createApiApp();
});

afterEach(() => {
  setRepositoryForTests(null);
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('health and versioned routes respond cleanly', async () => {
  const h1 = await requestApp('GET', '/api/health');
  assert.equal(h1.status, 200);
  assert.equal(h1.json.ok, true);
  assert.equal(h1.json.database, 'json');

  const h2 = await requestApp('GET', '/api/v1/health');
  assert.equal(h2.status, 200);
  assert.equal(h2.json.ok, true);
});

test('auth register, login, recovery, and strict DEMO_AUTH_MODE=false enforcement', async () => {
  const reg = await requestApp('POST', '/api/auth/register', {
    body: {
      name: 'Taylor Reed',
      email: 'taylor@example.com',
      password: 'Password123!',
      role: 'customer',
    },
  });
  assert.equal(reg.status, 201);
  assert.ok(typeof reg.json.token === 'string');

  const dup = await requestApp('POST', '/api/auth/register', {
    body: {
      name: 'Taylor Reed',
      email: 'taylor@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(dup.status, 409);

  const badLogin = await requestApp('POST', '/api/auth/login', {
    body: { email: 'taylor@example.com', password: 'WrongPassword!' },
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await requestApp('POST', '/api/auth/login', {
    body: { email: 'taylor@example.com', password: 'Password123!' },
  });
  assert.equal(goodLogin.status, 200);
  const token = String(goodLogin.json.token);

  process.env.DEMO_AUTH_MODE = 'false';
  const unauthBootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_cust_1' },
  });
  assert.equal(unauthBootstrap.status, 401);

  const jwtBootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(jwtBootstrap.status, 200);
  const session = jwtBootstrap.json.session as { email: string };
  assert.equal(session.email, 'taylor@example.com');

  const recover = await requestApp('POST', '/api/auth/recover', {
    body: { email: 'taylor@example.com' },
  });
  assert.equal(recover.status, 200);
  const resetToken = String(recover.json.resetToken);

  const reset = await requestApp('POST', '/api/auth/reset-password', {
    body: { token: resetToken, newPassword: 'NewPassword456!' },
  });
  assert.equal(reset.status, 200);

  const loginNew = await requestApp('POST', '/api/auth/login', {
    body: { email: 'taylor@example.com', password: 'NewPassword456!' },
  });
  assert.equal(loginNew.status, 200);

  const seedLogin = await requestApp('POST', '/api/auth/login', {
    body: { email: 'alex.lin@example.com', password: 'SmartStock123!' },
  });
  assert.equal(seedLogin.status, 200);
  const seedUser = seedLogin.json.user as Record<string, unknown>;
  assert.equal(seedUser.passwordHash, undefined);
});

test('RBAC and tenant isolation deny unauthorized actions and record audit events', async () => {
  const staffCreateProduct = await requestApp('POST', '/api/business/products', {
    headers: { 'x-user-id': 'usr_staff_1' },
    body: { title: 'Unauthorized Croissant', price: 5 },
  });
  assert.equal(staffCreateProduct.status, 403);
  assert.equal(staffCreateProduct.json.code, 'FORBIDDEN');

  const customerAdminAction = await requestApp('POST', '/api/admin/businesses/biz_hearth/decision', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: { decision: 'suspended', reason: 'Attempted escalation' },
  });
  assert.equal(customerAdminAction.status, 403);

  const adminBootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_adm_1' },
  });
  assert.equal(adminBootstrap.status, 200);
  const audits = adminBootstrap.json.auditEvents as Array<{ action: string }>;
  assert.ok(audits.some((a) => a.action.includes('staff attempted product creation')));
});

test('order idempotency, capacity check, cancellation release, and inventory bounds', async () => {
  const bootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_cust_1' },
  });
  const products = bootstrap.json.products as Array<{
    id: string;
    orderType: string;
    slots: Array<{ id: string; remaining: number }>;
  }>;
  const target = products.find((p) => p.slots.length > 0 && p.slots[0].remaining >= 1);
  assert.ok(target);
  const slotId = target.slots[0].id;
  const initialRemaining = target.slots[0].remaining;

  const order1 = await requestApp('POST', '/api/orders', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: {
      productId: target.id,
      quantity: 1,
      fulfillmentMethod: 'pickup',
      slotId,
      paymentMode: 'card',
      idempotencyKey: 'idem-key-1',
    },
  });
  assert.equal(order1.status, 201);
  assert.equal(order1.json.deduplicated, false);

  const orderRetry = await requestApp('POST', '/api/orders', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: {
      productId: target.id,
      quantity: 1,
      fulfillmentMethod: 'pickup',
      slotId,
      paymentMode: 'card',
      idempotencyKey: 'idem-key-1',
    },
  });
  assert.equal(orderRetry.status, 200);
  assert.equal(orderRetry.json.deduplicated, true);

  const createdOrder = order1.json.order as { id: string };
  const cancelRes = await requestApp('POST', `/api/orders/${createdOrder.id}/cancel`, {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: { reason: 'Testing slot release' },
  });
  assert.equal(cancelRes.status, 200);
  const cancelledOrder = cancelRes.json.order as { orderStatus: string; paymentStatus: string };
  assert.equal(cancelledOrder.orderStatus, 'cancelled');
  assert.equal(cancelledOrder.paymentStatus, 'refunded');

  const afterBootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_cust_1' },
  });
  const afterProduct = (afterBootstrap.json.products as typeof products).find((p) => p.id === target.id);
  assert.equal(afterProduct?.slots[0].remaining, initialRemaining);

  const bizBootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_biz_1' },
  });
  const inv = (bizBootstrap.json.inventory as Array<{ id: string; onHand: number }>)[0];
  assert.ok(inv);

  const overWastage = await requestApp('POST', `/api/business/inventory/${inv.id}/movement`, {
    headers: { 'x-user-id': 'usr_biz_1' },
    body: { type: 'wastage', quantity: inv.onHand + 500, reason: 'Impossible wastage' },
  });
  assert.equal(overWastage.status, 400);
});

test('marketplace search, order listing, enquiry conversion, business cancel release, and reports', async () => {
  const mkt = await requestApp('GET', '/api/marketplace?q=rye&sort=price_asc&page=1&limit=5');
  assert.equal(mkt.status, 200);
  const mktProducts = mkt.json.products as Array<{ title: string }>;
  assert.ok(mktProducts.length >= 1);
  assert.ok(mktProducts.some((p) => p.title.toLowerCase().includes('rye')));

  const ordersPage = await requestApp('GET', '/api/orders?page=1&limit=5', {
    headers: { 'x-user-id': 'usr_cust_1' },
  });
  assert.equal(ordersPage.status, 200);
  assert.ok(Array.isArray(ordersPage.json.orders));

  // Enquiry -> Quote -> Convert into confirmed order
  const enqRes = await requestApp('POST', '/api/enquiries', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: {
      businessId: 'biz_hearth',
      productTitle: 'Custom Celebration Loaf',
      targetDate: 'Sun, Dec 6',
      quantity: 2,
      notes: 'No sesame',
    },
  });
  assert.equal(enqRes.status, 201);
  const enquiry = enqRes.json.enquiry as { id: string };

  const convertRes = await requestApp('PATCH', `/api/business/enquiries/${enquiry.id}`, {
    headers: { 'x-user-id': 'usr_biz_1' },
    body: { status: 'Converted', quotedPrice: 18 },
  });
  assert.equal(convertRes.status, 200);
  const convertedOrder = convertRes.json.order as { id: string; totalAmount: number; orderType: string };
  assert.equal(convertedOrder.totalAmount, 36);
  assert.equal(convertedOrder.orderType, 'custom');

  // Business-initiated cancellation releases slot and refunds paid order
  const custBootstrap = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_cust_1' },
  });
  const prod = (custBootstrap.json.products as Array<{ id: string; slots: Array<{ id: string; remaining: number }> }>)
    .find((p) => p.slots.length > 0 && p.slots[0].remaining >= 1);
  assert.ok(prod);
  const beforeRemaining = prod.slots[0].remaining;

  const newOrdRes = await requestApp('POST', '/api/orders', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: {
      productId: prod.id,
      quantity: 1,
      fulfillmentMethod: 'pickup',
      slotId: prod.slots[0].id,
      paymentMode: 'card',
    },
  });
  assert.equal(newOrdRes.status, 201);
  const ord = newOrdRes.json.order as { id: string };

  const bizCancel = await requestApp('POST', `/api/business/orders/${ord.id}/transition`, {
    headers: { 'x-user-id': 'usr_biz_1' },
    body: { nextStatus: 'cancelled', reason: 'Oven maintenance' },
  });
  assert.equal(bizCancel.status, 200);
  const cancelled = bizCancel.json.order as { orderStatus: string; paymentStatus: string };
  assert.equal(cancelled.orderStatus, 'cancelled');
  assert.equal(cancelled.paymentStatus, 'refunded');

  const afterMkt = await requestApp('GET', '/api/bootstrap', {
    headers: { 'x-user-id': 'usr_cust_1' },
  });
  const afterProd = (afterMkt.json.products as Array<{ id: string; slots: Array<{ remaining: number }> }>)
    .find((p) => p.id === prod.id);
  assert.equal(afterProd?.slots[0].remaining, beforeRemaining);

  // Business profile update & reports RBAC
  const profilePatch = await requestApp('PATCH', '/api/business/profile', {
    headers: { 'x-user-id': 'usr_biz_1' },
    body: { cutoffSummary: 'Cut-off Fri 17:00' },
  });
  assert.equal(profilePatch.status, 200);

  const staffReport = await requestApp('GET', '/api/business/reports', {
    headers: { 'x-user-id': 'usr_staff_1' },
  });
  assert.equal(staffReport.status, 403);

  const ownerReport = await requestApp('GET', '/api/business/reports', {
    headers: { 'x-user-id': 'usr_biz_1' },
  });
  assert.equal(ownerReport.status, 200);
  assert.ok(ownerReport.json.salesSummary);
  assert.ok(ownerReport.json.inventorySummary);

  // Business onboarding + Admin approval + Support case resolution
  const appRes = await requestApp('POST', '/api/business-applications', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: { name: 'Cedar Apiary', category: 'Specialty Foods', location: 'Cedar Park' },
  });
  assert.equal(appRes.status, 201);
  const biz = appRes.json.business as { id: string };

  const dupApp = await requestApp('POST', '/api/business-applications', {
    headers: { 'x-user-id': 'usr_cust_1' },
    body: { name: 'cedar apiary', category: 'Specialty Foods', location: 'Cedar Park' },
  });
  assert.equal(dupApp.status, 409);

  const approveRes = await requestApp('POST', `/api/admin/businesses/${biz.id}/decision`, {
    headers: { 'x-user-id': 'usr_adm_1' },
    body: { decision: 'approved', reason: 'Permit verified' },
  });
  assert.equal(approveRes.status, 200);
});
