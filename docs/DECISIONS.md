# SmartStock — Architecture Decision Log

## DEC-001
- **Decision:** Use a dual-repository persistence layer supporting MongoDB (Mongoose) when `MONGODB_URI` is set, with automatic fallback to the JSON file repository (`data/smartstock.json` locally, `os.tmpdir()` on Vercel).
- **Why:** PRD/Architecture specify MongoDB (MERN), while the existing repository and Vercel deployment run without a provisioned `MONGODB_URI` yet. A `DataStoreRepository` transaction interface lets services work identically across both backends.
- **Alternatives considered:** Hard-requiring `MONGODB_URI` on startup (breaks local/Vercel out-of-the-box) or staying permanently on JSON (cannot scale across stateless Vercel instances).
- **Impact:** Adds `server/config/database.ts`, `server/models/schemas.ts`, `server/repositories/mongoRepository.ts`, and `server/repositories/jsonRepository.ts`.
- **Date:** 2026-12-04

## DEC-002
- **Decision:** Implement real HS256 JWT authentication + `scrypt` password hashing (`/api/auth/*`) using Node's built-in `node:crypto`, AND support opt-in `DEMO_AUTH_MODE` (`true` by default when `NODE_ENV !== 'production'` or explicitly enabled via env) for the frontend's `x-user-id` role switcher.
- **Why:** PRD `FR-AUTH-01..03` requires real authentication and server-verified identity, while the existing AI Studio frontend (`src/App.tsx`, `src/api.ts`) has no login UI and relies on `x-user-id` switching. Built-in `node:crypto` avoids `bcrypt`/`jsonwebtoken` dependency bloat.
- **Alternatives considered:** Blocking `x-user-id` immediately (breaks existing UI) or skipping real auth entirely (violates PRD security requirements).
- **Impact:** Bearer JWT takes precedence on every request; `x-user-id` works only when `DEMO_AUTH_MODE=true` and no Bearer token is sent.
- **Date:** 2026-12-04

## DEC-003
- **Decision:** Mount all API routes under both `/api` and `/api/v1`, and return `{ success: false, message, code, errors, error }` on errors.
- **Why:** Master Prompt recommends `/api/v1/` and `{ success, message, code, errors }`, whereas `src/api.ts` calls `/api/*` and reads `data.error`. Mounting both prefixes and including `error` alongside `message` preserves 100% frontend compatibility.
- **Alternatives considered:** Refactoring all `src/api.ts` URLs to `/api/v1/*` only.
- **Impact:** Zero breaking changes for `src/api.ts` while supporting versioned `/api/v1/*` consumers.
- **Date:** 2026-12-04

## DEC-004
- **Decision:** Keep the modular monolith inside `server/` (adapting the existing `server/` + `server.ts` + `api/index.ts` layout) rather than creating a separate `backend/` package.
- **Why:** Master Prompt Section 18 instructs adapting to existing project structure; `package.json`, `vite.config.ts`, `tsconfig.json`, and `vercel.json` already wire `server/` and `api/index.ts`.
- **Alternatives considered:** Moving everything into a new `backend/` folder (would break Vite/Vercel/npm scripts unnecessarily).
- **Impact:** Clean layered folders (`config`, `constants`, `models`, `repositories`, `middlewares`, `validators`, `services`, `controllers`, `routes`, `utils`) live under `server/`.
- **Date:** 2026-12-04

## DEC-005
- **Decision:** Use Node.js built-in test runner (`node:test` / `tsx --test`) for unit and integration tests.
- **Why:** Avoids installing heavy test frameworks (`jest`/`vitest`) while supporting TypeScript tests directly with `tsx`.
- **Alternatives considered:** Installing Vitest or Jest.
- **Impact:** Tests live in `tests/unit/` and `tests/integration/` and run via `npm test`.
- **Date:** 2026-12-04
