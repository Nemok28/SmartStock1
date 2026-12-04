# SmartStock — API Contract

All endpoints are mounted under both `/api` (used by `src/api.ts`) and `/api/v1`.
Authentication: `Authorization: Bearer <jwt>` (or `x-user-id` when `DEMO_AUTH_MODE=true`).

## Health & Auth

### `GET /api/health`
- **Auth:** Public
- **Response (`200`):** `{ "ok": true, "service": "smartstock-api", "database": "mongodb" | "json", "timestamp": "..." }`

### `POST /api/auth/register`
- **Auth:** Public
- **Request:** `{ name, email, password, role?: "customer" | "business_owner" }`
- **Response (`201`):** `{ token, user }`
- **Errors:** `400 VALIDATION_ERROR`, `409 CONFLICT` (email exists)

### `POST /api/auth/login`
- **Auth:** Public
- **Request:** `{ email, password }`
- **Response (`200`):** `{ token, user }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `429 RATE_LIMITED`

### `GET /api/auth/me`
- **Auth:** Authenticated
- **Response (`200`):** `{ user }`

### `POST /api/auth/recover`
- **Auth:** Public
- **Request:** `{ email }`
- **Response (`200`):** `{ success: true, message: "If an account exists, recovery instructions have been issued.", resetToken?: string }` *(resetToken returned only in non-production/demo mode; never leaks whether email exists)*

### `POST /api/auth/reset-password`
- **Auth:** Public
- **Request:** `{ token, newPassword }`
- **Response (`200`):** `{ success: true, message: "Password updated." }`

## Marketplace & Bootstrap

### `GET /api/bootstrap`
- **Auth:** Authenticated (or demo `x-user-id`)
- **Response (`200`):** `{ session, users, businesses, products, orders, inventory, movements, supportCases, auditEvents, notifications, enquiries }` (role-scoped & tenant-scoped)

### `GET /api/marketplace`
- **Auth:** Public
- **Query:** `q?`, `category?`, `orderType?`, `fulfillment?`, `sort?` (`distance | price_asc | price_desc`), `page?`, `limit?`
- **Response (`200`):** `{ businesses, products, meta: { totalBusinesses, totalProducts, page, limit } }`

## Customer Orders, Enquiries & Support

### `GET /api/orders`
- **Auth:** Authenticated (role/tenant-scoped)
- **Query:** `status?`, `dueDateKey?`, `page?`, `limit?`
- **Response (`200`):** `{ orders, meta: { total, page, limit } }`

### `POST /api/orders`
- **Auth:** Authenticated
- **Request:** `{ productId, quantity, fulfillmentMethod, slotId?, paymentMode?, idempotencyKey? }`
- **Response (`201` new / `200` deduplicated):** `{ order, deduplicated }`
- **Errors:** `400`, `409` (slot capacity / stock exhaustion)

### `POST /api/orders/:id/approve-change`
- **Auth:** Order owner (`customerId === user.id`) or `admin`
- **Response (`200`):** `{ order }`

### `POST /api/orders/:id/cancel`
- **Auth:** Order owner or `admin`
- **Request:** `{ reason? }`
- **Response (`200`):** `{ order }`

### `POST /api/enquiries`
- **Auth:** Authenticated
- **Request:** `{ businessId, productId?, productTitle, targetDate, quantity, notes }`
- **Response (`201`):** `{ enquiry }`

### `POST /api/support-cases`
- **Auth:** Order owner or `admin`
- **Request:** `{ orderId, title, description, requestedRefundAmount? }`
- **Response (`201`):** `{ supportCase }`

## Business Onboarding & Operations

### `POST /api/business-applications`
- **Auth:** Authenticated
- **Request:** `{ name, category, specialty?, location, address?, ownerName?, evidenceStatus? }`
- **Response (`201`):** `{ business }`
- **Errors:** `409` duplicate name

### `PATCH /api/business/profile`
- **Auth:** `business_owner` or `admin`
- **Request:** `{ specialty?, location?, address?, fulfillmentMethods?, cutoffSummary?, cancellationPolicy?, availabilityHighlight? }`
- **Response (`200`):** `{ business }`

### `POST /api/business/orders/:id/transition`
- **Auth:** `business_owner`, `business_staff` (same `businessId`), or `admin`
- **Request:** `{ nextStatus, proposedWindow?, proposedReason?, reason? }`
- **Response (`200`):** `{ order }`

### `POST /api/business/products`
- **Auth:** `business_owner` or `admin`
- **Request:** `{ title, description?, price, orderType?, dailyCapacityCap?, maxQtyPerOrder?, leadTimeHours?, cutoffRule?, fulfillmentMethods? }`
- **Response (`201`):** `{ product }`

### `PATCH /api/business/products/:id`
- **Auth:** `business_owner` (same `businessId`) or `admin`
- **Request:** Partial product fields (`title`, `description`, `price`, `orderType`, `status`, `dailyCapacityCap`, `maxQtyPerOrder`, `leadTimeHours`, `cutoffRule`, `fulfillmentMethods`)
- **Response (`200`):** `{ product }`

### `PATCH /api/business/enquiries/:id`
- **Auth:** `business_owner`, `business_staff` (same `businessId`), or `admin`
- **Request:** `{ status: "Quoted" | "Converted" | "Declined", quotedPrice? }`
- **Response (`200`):** `{ enquiry, order? }`

### `GET /api/business/reports`
- **Auth:** `business_owner` or `admin`
- **Response (`200`):** `{ scopeBusinessId, salesSummary, inventorySummary }`

## Inventory & Stock Movements

### `POST /api/business/inventory`
- **Auth:** `business_owner`, `business_staff`, or `admin`
- **Request:** `{ name, category, onHand, threshold, unit, expiryDate? }`
- **Response (`201`):** `{ item }`

### `POST /api/business/inventory/:id/movement`
- **Auth:** `business_owner`, `business_staff` (same `businessId`), or `admin`
- **Request:** `{ type: "receipt" | "wastage" | "correction" | "consumption", quantity, reason }`
- **Response (`200`):** `{ item, movement }`

## Admin & Notifications

### `POST /api/admin/businesses/:id/decision`
- **Auth:** `admin`
- **Request:** `{ decision: "approved" | "rejected" | "info_requested" | "suspended", reason }`
- **Response (`200`):** `{ business }`

### `POST /api/admin/support-cases/:id/resolve`
- **Auth:** `admin`
- **Request:** `{ refundAmount, reason }`
- **Response (`200`):** `{ supportCase, order? }`

### `POST /api/notifications/read`
- **Auth:** Authenticated
- **Response (`200`):** `{ ok: true }`
