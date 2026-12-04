# SmartStock — Database Design

## Persistence Modes
- **MongoDB (Mongoose)** when `MONGODB_URI` is configured (`server/models/schemas.ts`, `server/repositories/mongoRepository.ts`).
- **JSON Repository Fallback** when `MONGODB_URI` is unset (`server/repositories/jsonRepository.ts`), stored at `data/smartstock.json` locally or `os.tmpdir()/smartstock-data/smartstock.json` on Vercel.

## Entities & Fields

1. **User** (`users`)
   - `id` (string, unique), `name`, `initials`, `email` (unique, lowercase), `role` (`customer | business_owner | business_staff | admin`), `businessId?`, `passwordHash?` (never returned in API), `resetTokenHash?`, `resetTokenExpiresAt?`, `status` (`active | suspended`).
2. **Business** (`businesses`)
   - `id` (unique), `name` (unique case-insensitive lookup), `category`, `specialty`, `location`, `address`, `distanceKm`, `ownerName`, `ownerUserId`, `status` (`pending | approved | info_requested | rejected | suspended`), `evidenceStatus`, `submittedAt`, `fulfillmentMethods[]`, `cutoffSummary`, `availabilityHighlight`, `primaryActionLabel`, `primaryOrderTypeBadge`, `imageUrl`, `dateWindows[]`, `cancellationPolicy`, `statusReason?`.
3. **Product** (`products`)
   - `id` (unique), `businessId` (indexed), `title`, `description`, `price`, `orderType` (`pre-order | ready-stock | made-to-order | custom`), `status` (`published | paused | archived | draft`), `dailyCapacityCap`, `maxQtyPerOrder`, `leadTimeHours`, `cutoffRule`, `fulfillmentMethods[]`, `deliveryFee`, `stockOnHand?`, `imageUrl`, `slots[]` (`CapacitySlot`), `cancellationPolicy`.
4. **Order** (`orders`)
   - `id` (unique, e.g. `ORD-4830`), `idempotencyKey?` (indexed sparse with `customerId`), `customerId` (indexed), `customerName`, `businessId` (indexed), `businessName`, `productId`, `productTitle`, `orderType`, `quantity`, `unitPrice`, `fulfillmentMethod`, `fulfillmentFee`, `totalAmount`, `slotId?`, `windowLabel`, `dueDateKey`, `orderStatus`, `paymentStatus`, `paymentMethodLabel`, `refundAmount?`, `proposedWindow?`, `proposedReason?`, `cancellationEligible`, `cancellationNote`, `pickupAddress`, `createdAt`, `history[]`.
5. **InventoryItem** (`inventory_items`)
   - `id` (unique), `businessId` (indexed), `name`, `category` (`Raw Material | Finished Goods`), `linkedProductId?`, `onHand`, `reserved`, `threshold`, `unit`, `expiryDate?`, `lastUpdated`.
6. **StockMovement** (`stock_movements`)
   - `id` (unique), `businessId` (indexed), `itemId` (indexed), `itemName`, `type` (`receipt | reservation | consumption | release | wastage | correction`), `delta`, `unit`, `reason`, `orderId?`, `actor`, `timestamp`. (Append-only).
7. **SupportCase** (`support_cases`)
   - `id` (unique), `orderId` (indexed), `businessId`, `businessName`, `customerId` (indexed), `customerName`, `title`, `description`, `status`, `requestedRefundAmount`, `assignedOwner`, `createdAt`, `resolutionNote?`.
8. **AuditEvent** (`audit_events`)
   - `id` (unique), `actor`, `actorRole`, `action`, `targetType`, `targetId`, `targetName`, `reason`, `timestamp`. (Append-only).
9. **NotificationItem** (`notifications`)
   - `id` (unique), `recipientId` (indexed), `role`, `title`, `message`, `orderId?`, `timestamp`, `read`.
10. **CustomEnquiry** (`custom_enquiries`)
    - `id` (unique), `customerId`, `customerName`, `businessId` (indexed), `businessName`, `productId?`, `productTitle`, `targetDate`, `quantity`, `notes`, `status`, `quotedPrice?`, `createdAt`.

## Key Indexes & Integrity
- Unique indexes on `User.id`, `User.email`, `Business.id`, `Product.id`, `Order.id`, `InventoryItem.id`, `StockMovement.id`, `SupportCase.id`, `AuditEvent.id`, `NotificationItem.id`, `CustomEnquiry.id`.
- Compound index `{ customerId: 1, idempotencyKey: 1 }` on `Order` for duplicate prevention.
- Soft deletion: `Product.status = 'archived'` and `Business.status = 'suspended' | 'rejected'` preserve historical `Order` and `AuditEvent` records.
