import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from '../../server/utils/crypto.ts';
import {
  validateBusinessDecision,
  validateCreateOrder,
  validateRecordMovement,
  validateRegister,
  validateResolveSupportCase,
} from '../../server/validators/schemas.ts';

test('scrypt password hashing verifies valid passwords and rejects invalid ones', () => {
  const hash = hashPassword('StrongPass!2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('StrongPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass!2026', hash), false);
  assert.equal(verifyPassword('StrongPass!2026', 'malformed'), false);
});

test('HS256 JWT signs, verifies, detects tampering, and rejects expired tokens', () => {
  const secret = 'unit-test-secret-value';
  const token = signJwt({ sub: 'usr_1', role: 'customer' }, secret, 300);
  const decoded = verifyJwt(token, secret);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'usr_1');
  assert.equal(decoded.role, 'customer');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifyJwt(tampered, secret), null);
  assert.equal(verifyJwt(token, 'wrong-secret'), null);

  const expired = signJwt({ sub: 'usr_1', role: 'customer' }, secret, -10);
  assert.equal(verifyJwt(expired, secret), null);
});

test('validators reject invalid payloads and normalize valid inputs', () => {
  const badReg = validateRegister({ name: 'A', email: 'not-an-email', password: '123', role: 'admin' });
  assert.ok(badReg.errors.length >= 3);

  const goodReg = validateRegister({
    name: '  Maya Lin ',
    email: 'Maya@Example.com ',
    password: 'Password123!',
    role: 'business_owner',
  });
  assert.equal(goodReg.errors.length, 0);
  assert.equal(goodReg.data?.email, 'maya@example.com');
  assert.equal(goodReg.data?.role, 'business_owner');

  const badOrder = validateCreateOrder({ productId: '', quantity: 0, fulfillmentMethod: 'drone' });
  assert.equal(badOrder.errors.length, 3);

  const badMove = validateRecordMovement({ type: 'wastage', quantity: -5, reason: '  ' });
  assert.equal(badMove.errors.length, 2);

  const badAdmin = validateBusinessDecision({ decision: 'approved', reason: '' });
  assert.equal(badAdmin.errors.length, 1);

  const badRefund = validateResolveSupportCase({ refundAmount: -10, reason: '' });
  assert.equal(badRefund.errors.length, 2);
});
