# SmartStock — Project Context

- **Project name:** SmartStock
- **Project purpose:** Multi-business pre-order marketplace and demand-based inventory management platform helping local small businesses convert customer demand into actionable orders, capacity plans, and traceable stock decisions.
- **Target users:**
  - `customer`: Discovers approved local businesses, places ready-stock / pre-order / made-to-order orders or custom enquiries, tracks status, requests cancellations/support.
  - `business_owner`: Onboards business, manages catalogue/capacity/cut-offs, oversees orders, inventory, raw materials, and reports.
  - `business_staff`: Restricted operational access to business orders and permitted stock movements.
  - `admin`: Reviews/verifies/suspends businesses, investigates orders/payments, resolves support cases/refunds, reviews audit logs.
- **Core modules:**
  1. Authentication & RBAC
  2. Business Onboarding & Verification
  3. Marketplace & Product Catalogue
  4. Orders, Capacity Slots & Custom Enquiries
  5. Inventory, Raw Materials & Stock Movements
  6. Notifications, Support Cases & Admin Audit/Operations
- **Technology stack:** React 19 + Vite 8 + Tailwind CSS (frontend), Node.js + Express 4 + TypeScript (backend), MongoDB via Mongoose (target DB) with JSON file repository fallback when `MONGODB_URI` is unset, Vercel Serverless + Vite static build (deployment).
- **Backend architecture:** Modular monolith (`config → routes → middlewares → validators → controllers → services → repositories → models/store`).
- **Database:** MongoDB (primary via `MONGODB_URI`) / local JSON store (`data/smartstock.json` locally, `/tmp/smartstock-data/smartstock.json` on Vercel) when `MONGODB_URI` is unconfigured.
- **Authentication strategy:** HS256 JWT Bearer auth (`/api/auth/*`, `/api/v1/auth/*`) with `scrypt` password hashing; opt-in `DEMO_AUTH_MODE=true` preserves compatibility with the AI Studio frontend's `x-user-id` role switcher.
- **Authorization strategy:** Server-side RBAC middleware (`customer`, `business_owner`, `business_staff`, `admin`) + strict `businessId` (`tenantId`) and `customerId` ownership checks; denied attempts recorded in `AuditEvent`.
- **Important integrations:** Optional payment gateway (currently simulated `card` / `pay_at_pickup` states per PRD pilot option), in-app transactional notifications (email/SMS/push external providers deferred).
- **Current implementation status:** Migrating prototype Express routes in `server/app.ts` into a layered modular monolith with JWT auth, validation, centralized error handling, MongoDB/JSON dual repository, and automated tests.
- **Current development phase:** Phase 1 — MVP Pilot Backend Hardening.
- **Important constraints:**
  - Preserve `/api/*` endpoints and `{ error }` response compatibility expected by `src/api.ts`.
  - Vercel serverless root is read-only (`/tmp` only for ephemeral JSON fallback).
  - Never expose `passwordHash`, secrets, or production stack traces.
