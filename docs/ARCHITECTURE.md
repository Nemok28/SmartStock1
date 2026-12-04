# SmartStock — Backend Architecture

Derived from `public/assets/aistudio/SmartStock_System_Architecture_8e6690cc.pdf` and adapted to the existing `server/` + `api/` + `src/` codebase.

## Architecture Style
Modular Monolith running on Node.js + Express.js:
- **Local Dev / Node Server (`server.ts`):** Mounts Express API + Vite dev middleware (or static `dist/` in production).
- **Vercel Serverless (`api/index.ts`):** Exports the Express app (`createApiApp()`) without `.listen()`; `vercel.json` serves `dist/` static assets and rewrites `/api/(.*)` to `/api`.

## Request Data Flow
```text
React Frontend (src/)
   ↓ HTTPS / JSON
Express App (server/app.ts) — Security headers, CORS, JSON parser, Request ID
   ↓
Routes (server/routes/*) — /api/* and /api/v1/*
   ↓
Middlewares (server/middlewares/*) — Rate limit → Auth (JWT / DEMO_AUTH_MODE) → RBAC → Validator
   ↓
Controllers (server/controllers/*) — Parse input, invoke service, map HTTP status
   ↓
Services (server/services/*) — Business rules, state machines, transactions, audit & notifications
   ↓
Repositories (server/repositories/*) — MongoDB (Mongoose) OR JSON store fallback
   ↓
Database (MongoDB via MONGODB_URI, or data/smartstock.json / /tmp fallback)
   ↓
Centralized Error Handler (server/middlewares/errorHandler.ts)
```

## Main Modules
1. `auth` — Registration, login, JWT tokens, recovery tokens, demo mode resolution
2. `marketplace` — Bootstrap state, public business/product discovery
3. `orders` — Order creation (idempotent + atomic slot/stock checks), cancellations, change approvals, enquiries, support cases
4. `business` — Onboarding applications, business profile updates, order lifecycle transitions, product CRUD
5. `inventory` — Raw material / finished goods items, stock movements, low-stock threshold alerts, audit events
6. `admin` — Business verification/suspension decisions, support case resolution & refunds, audit logs
7. `notifications` — In-app transactional notifications

## External Services & Deferrals
- **Database:** MongoDB primary when `MONGODB_URI` is configured; JSON repository fallback for zero-config local/preview runs.
- **Cache / Queues / Cloud Storage / Payment Gateway / Email-SMS:** Interfaces and state fields are modeled (`paymentStatus`, `NotificationItem`), while external third-party SDKs remain deferred pending PRD Section 22 provider decisions.
