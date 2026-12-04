# SmartStock — Backend Requirements

Derived from `public/assets/aistudio/SmartStock_Product_Requirements_Document__1__de15efde.pdf` and frontend expectations (`src/api.ts`, `src/App.tsx`).

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-001 | Users (customer, business owner/staff, admin) can register and sign in with credentials; invalid credentials return actionable errors. | PRD FR-AUTH-01 | P0 | Auth routes, `User` passwordHash, JWT issuance, rate limiting | Implemented |
| REQ-002 | Enforce server-side RBAC and tenant (`businessId`) isolation; log security-relevant denials. | PRD FR-AUTH-02, NFR-SEC-01 | P0 | `authenticate` + `requireRoles` middleware, tenant ownership checks, `AuditEvent` logging | Implemented |
| REQ-003 | Support password recovery token flow without leaking account existence. | PRD FR-AUTH-03 | P0 | Recovery request & reset endpoints, hashed/expiring tokens | Implemented |
| REQ-004 | Business owners can submit onboarding applications; duplicates rejected (`409`). | PRD FR-BIZ-01 | P0 | `POST /api/business-applications`, validation, `AuditEvent` | Implemented |
| REQ-005 | Admins can approve, reject, suspend, or request info for businesses with mandatory audit reason. | PRD FR-BIZ-02, FR-ADM-02 | P0 | `POST /api/admin/businesses/:id/decision`, notifications, audit log | Implemented |
| REQ-006 | Business owners can update business profile, hours, service area, and fulfillment options. | PRD FR-BIZ-03 | P0 | `PATCH /api/business/profile` (ASSUMPTION: additive endpoint matching PRD FR-BIZ-03) | Implemented |
| REQ-007 | Customers browse/search/filter only approved businesses and published products. | PRD FR-MKT-01..04 | P0 | `GET /api/bootstrap`, `GET /api/marketplace` filtering unapproved/paused/archived | Implemented |
| REQ-008 | Business owners create, edit, pause, and archive only their own products with valid pricing/caps/limits. | PRD FR-MKT-05..06, FR-OPS-01..02 | P0 | `POST /api/business/products`, `PATCH /api/business/products/:id` | Implemented |
| REQ-009 | Customers place orders with server-side validation, idempotency key deduplication, atomic slot capacity decrement, and ready-stock reservation. | PRD FR-ORD-01..03, FR-INV-02, NFR-REL-01 | P0 | `POST /api/orders` inside DB transaction | Implemented |
| REQ-010 | Businesses transition orders across valid states; customer change proposals require customer approval; rejections/cancellations release slots/stock and handle refunds. | PRD FR-ORD-04..07 | P0 | `POST /api/business/orders/:id/transition`, `POST /api/orders/:id/approve-change`, `POST /api/orders/:id/cancel` | Implemented |
| REQ-011 | Support custom order enquiries without counting them as confirmed orders. | PRD FR-ORD-08, FR-OPS-05 | P1 | `POST /api/enquiries`, business quote/convert support | Implemented |
| REQ-012 | Maintain finished-goods and raw-material inventory with explicit units, low-stock thresholds, non-negative bounds, and immutable `StockMovement` logs. | PRD FR-INV-01..08 | P0/P1 | `POST /api/business/inventory`, `POST /api/business/inventory/:id/movement` | Implemented |
| REQ-013 | Track payment status separately from order status and support admin support case resolution & partial/full refunds with audit reason. | PRD FR-PAY-01..04, FR-ADM-04 | P0/P1 | `POST /api/support-cases`, `POST /api/admin/support-cases/:id/resolve` | Implemented |
| REQ-014 | Trigger transactional notifications for key order/business/case events and allow marking read. | PRD FR-NOT-01 | P0 | `NotificationItem` persistence, `POST /api/notifications/read` | Implemented |
| REQ-015 | Record immutable-style `AuditEvent` entries for sensitive admin, business, stock, and security-denial actions. | PRD FR-AUD-01 | P0 | `AuditEvent` repository writes, admin audit visibility | Implemented |
| REQ-016 | ASSUMPTION: Support `/api/*` (for existing AI Studio frontend) alongside `/api/v1/*` and preserve `DEMO_AUTH_MODE` header switching while enabling JWT auth. | Frontend `src/api.ts` + Master Prompt | P0 | Dual route mount + `auth` middleware | Implemented |
