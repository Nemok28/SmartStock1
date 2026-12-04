# SmartStock — Business Rules

All rules below MUST be enforced server-side in `server/services/` and `server/middlewares/`.

## Authentication & Access (BR-AUTH)
- **BR-AUTH-01:** Unauthenticated requests are rejected (`401`) on protected routes when `DEMO_AUTH_MODE` is disabled or no valid user/token is resolved.
- **BR-AUTH-02:** Only `admin` can access admin verification, support resolution, and full audit logs.
- **BR-AUTH-03:** `business_owner` and `business_staff` can only access/modify orders, inventory, and enquiries belonging to their own `businessId`.
- **BR-AUTH-04:** Only `business_owner` (or `admin`) can create or update product listings (`FR-MKT-05`); `business_staff` is denied (`403`) and the denial is audited.
- **BR-AUTH-05:** Customers can only view, approve changes on, cancel, or open support cases for their own orders (`order.customerId === user.id`, unless `admin`).

## Marketplace & Onboarding (BR-MKT / BR-BIZ)
- **BR-BIZ-01:** New business applications start in `pending` status; duplicate business names (case-insensitive) are rejected (`409`).
- **BR-BIZ-02:** Only `approved` businesses are shown as orderable in customer discovery and permitted to receive new orders (`FR-MKT-01`).
- **BR-BIZ-03:** Admin verification decisions (`approved`, `rejected`, `info_requested`, `suspended`) require a non-empty audit `reason` and emit an `AuditEvent` + owner notification.
- **BR-MKT-01:** Only `published` products from `approved` businesses can receive new orders; `paused`, `archived`, or `draft` products are rejected (`400`).

## Orders, Capacity & Inventory (BR-ORD / BR-INV)
- **BR-ORD-01:** Order creation validates product status, business approval, integer quantity (`1 <= qty <= maxQtyPerOrder`), allowed fulfillment method, capacity slot remaining (`slot.remaining >= qty`), and ready-stock availability (`stockOnHand >= qty` and `invItem.onHand - invItem.reserved >= qty`).
- **BR-ORD-02:** `idempotencyKey` + `customerId` deduplicates repeated order submissions, returning the existing order (`200`) with `deduplicated: true` instead of double-reserving stock/slots.
- **BR-ORD-03:** Order status transitions must follow `VALID_TRANSITIONS`:
  - `submitted` → `accepted | rejected | change_requested | cancelled`
  - `accepted` → `preparing | change_requested | cancelled`
  - `change_requested` → `accepted | cancelled | rejected`
  - `preparing` → `ready | cancelled`
  - `ready` → `fulfilled | cancelled`
  - Terminal states (`fulfilled`, `cancelled`, `rejected`) → none.
- **BR-ORD-04:** Seller-proposed changes (`change_requested`) require explicit customer approval (`POST /api/orders/:id/approve-change`) to become `accepted`.
- **BR-ORD-05:** Customer self-cancellation is allowed only in `submitted`, `accepted`, or `change_requested` states. Cancellations and rejections release reserved capacity slots, restore ready-stock `stockOnHand`, decrement `invItem.reserved`, log a `release` `StockMovement`, and mark `paid` orders as `refunded`.
- **BR-ORD-06:** Fulfilling an order marks `pay_at_pickup` as `paid`, decrements `invItem.onHand` and `invItem.reserved`, and logs a `consumption` `StockMovement`.
- **BR-ORD-07:** Custom enquiries (`CustomEnquiry`) are never counted as confirmed orders.
- **BR-INV-01:** Stock movements require positive quantity and non-empty `reason`; `onHand` can never fall below `0`.
- **BR-INV-02:** `wastage` and `correction` movements generate an `AuditEvent`.
- **BR-ADM-01:** Resolving a support case requires a non-empty audit `reason`; optional refund cannot exceed `order.totalAmount` and sets `paymentStatus` to `refunded` or `partially_refunded`.
