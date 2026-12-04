# SmartStock — Testing Strategy

## Test Runner
Uses Node.js built-in test runner via `npx tsx --test` (`npm test`).

## Test Layers
1. **Unit Tests (`tests/unit/`):**
   - Password hashing & JWT token verification (`utils/crypto`)
   - Input validators (`validators/schemas`)
   - Order state transition rules & stock calculation logic
2. **Integration Tests (`tests/integration/`):**
   - Executed in-process against the Express app (`createApiApp()`) using temporary JSON storage (no port binding required)
   - Authentication flows: register, login, invalid credentials, recovery/reset, `DEMO_AUTH_MODE=false` rejection
   - Authorization & tenant isolation: `business_staff` denied product creation (`403`), cross-tenant order/product/inventory access denied (`403`) + `AuditEvent` created, non-admin denied admin endpoints (`403`)
   - Critical business logic: order idempotency deduplication, slot capacity exhaustion (`409`), ready-stock reservation & cancellation release, non-negative inventory enforcement, admin refund bounds
