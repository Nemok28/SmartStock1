# SmartStock — Security Policy

- **Authentication:** HS256 JWT signed with `JWT_SECRET` (`node:crypto`), verified via `timingSafeEqual`. Passwords hashed with `crypto.scryptSync` + per-user 16-byte random salt.
- **Demo Mode Boundary:** `DEMO_AUTH_MODE` allows `x-user-id` resolution only when explicitly enabled (`true` in dev/demo; disable with `DEMO_AUTH_MODE=false` in strict production). Bearer JWT always takes precedence.
- **Authorization & Tenant Isolation:**
  - `requireRoles(...)` enforces route-level RBAC.
  - Services verify `order.customerId === user.id`, `product.businessId === user.businessId`, `order.businessId === user.businessId`, and `item.businessId === user.businessId`.
  - Cross-tenant and privilege-escalation attempts log an `AuditEvent` (`targetType: 'auth'` or resource type).
- **Sensitive Data Protection:**
  - `passwordHash`, `resetTokenHash`, and `resetTokenExpiresAt` are stripped before sending `users` or `session` to clients.
  - Secrets are read from environment variables (`JWT_SECRET`, `MONGODB_URI`), never hardcoded in source.
- **Transport & HTTP Hardening:**
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-XSS-Protection: 0`) via middleware; `app.disable('x-powered-by')`.
  - Configurable CORS allowlist (`CORS_ORIGIN`).
  - JSON body limit (`1mb`) and in-memory rate limiting on `/api/auth/*` and mutating endpoints.
- **Error Leakage:** Production responses omit stack traces and internal error details.
