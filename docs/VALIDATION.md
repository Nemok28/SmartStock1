# SmartStock — Input Validation

All untrusted `req.body` and `req.params` are validated server-side via `server/validators/schemas.ts` before reaching services.

## Validation Rules by Module
- **Auth:**
  - `register`: `name` (2–80 chars), `email` (valid email format, normalized lowercase), `password` (8–128 chars), `role` (`customer | business_owner`).
  - `login`: non-empty `email`, non-empty `password`.
  - `recover`: valid `email`.
  - `resetPassword`: non-empty `token`, `newPassword` (8–128 chars).
- **Orders:**
  - `createOrder`: non-empty `productId`, integer `quantity >= 1`, `fulfillmentMethod` in `['pickup', 'delivery']`, optional `paymentMode` in `['card', 'pay_at_pickup']`, optional `slotId`, optional `idempotencyKey`.
  - `cancelOrder`: optional `reason` (max 500 chars).
- **Enquiries & Support Cases:**
  - `createEnquiry`: non-empty `businessId`, `productTitle` (1–120 chars), `targetDate`, integer `quantity >= 1`, `notes` (1–1000 chars).
  - `createSupportCase`: non-empty `orderId`, `title` (1–120 chars), `description` (1–1500 chars), optional `requestedRefundAmount >= 0`.
- **Business & Products:**
  - `createBusinessApplication`: required `name` (2–100 chars), `category`, `location`; optional `specialty`, `address`, `ownerName`, `evidenceStatus`.
  - `updateBusinessProfile`: non-empty validated strings for `specialty`, `location`, `address`, `cutoffSummary`, `cancellationPolicy`, `availabilityHighlight`, `fulfillmentMethods` subset of `['pickup', 'delivery']`.
  - `transitionOrder`: `nextStatus` in valid `OrderStatus` enum, optional `proposedWindow`, `proposedReason`, `reason`.
  - `createProduct` / `updateProduct`: non-empty `title`, `price > 0`, `orderType` in `['pre-order', 'ready-stock', 'made-to-order', 'custom']`, `status` in `['published', 'paused', 'archived', 'draft']`, `dailyCapacityCap >= 1`, `maxQtyPerOrder >= 1`, `leadTimeHours >= 0`.
- **Inventory:**
  - `createInventoryItem`: non-empty `name`, `unit`, `category` in `['Raw Material', 'Finished Goods']`, `onHand >= 0`, `threshold >= 0`.
  - `recordMovement`: `type` in `['receipt', 'wastage', 'correction', 'consumption']`, `quantity > 0`, non-empty `reason`.
- **Admin:**
  - `businessDecision`: `decision` in `['approved', 'rejected', 'info_requested', 'suspended']`, non-empty `reason`.
  - `resolveSupportCase`: `refundAmount >= 0`, non-empty `reason`.
