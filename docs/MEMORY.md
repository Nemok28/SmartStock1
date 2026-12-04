# PROJECT MEMORY

## Current State
- **Current backend status:** Complete MVP modular Express monolith verified across lint, unit/integration tests, Vite build, and Vercel bundle.
- **Current module:** All core MVP backend modules completed.
- **Current implementation phase:** Ready for pilot deployment; MongoDB live verification and external provider integrations remain deferred.

## Completed
- `/docs` persistent AI context system (15 files including `MEMORY.md`)
- `server/config/` (`env.ts`, `database.ts`, `logger.ts`), `server/constants/domain.ts`, `server/utils/` (`crypto.ts`, `time.ts`)
- `server/models/schemas.ts`, `server/repositories/` (`types.ts`, `jsonRepository.ts`, `mongoRepository.ts`)
- `server/middlewares/` (`auth.ts`, `rbac.ts`, `rateLimit.ts`, `validate.ts`, `errorHandler.ts`), `server/validators/schemas.ts`
- `server/services/` (`auth`, `marketplace`, `order`, `orderRelease`, `business`, `inventory`, `admin`), `server/controllers/*`, `server/routes/*`
- `GET /api/marketplace`, `GET /api/orders`, `PATCH /api/business/profile`, `PATCH /api/business/enquiries/:id`, `GET /api/business/reports`, plus `/api/auth/*` and `/api/v1/*` aliases
- Frontend direct Login/Register modals (`src/components/AuthModals.tsx`), JWT token persistence (`src/api.ts`), active Pickup/Delivery syncing, and responsive layouts across all views
- Unit & integration test suite (`tests/unit/`, `tests/integration/`)

## In Progress
- None (MVP backend scope completed).

## Important Decisions
- `DEC-001`: MongoDB (Mongoose) primary when `MONGODB_URI` is set; JSON store fallback (`data/smartstock.json` locally, `os.tmpdir()` on Vercel) when unset.
- `DEC-002`: HS256 JWT (`node:crypto`) + `scrypt` password hashing, with opt-in `DEMO_AUTH_MODE` (`x-user-id`) for existing AI Studio frontend compatibility.
- `DEC-003`: Dual mount `/api` and `/api/v1` with `{ success: false, message, code, errors, error }` error envelope.
- `DEC-004`: Modular monolith inside `server/` preserving `server.ts` and `api/index.ts`.

## Important Constraints
- Keep `src/api.ts` compatible (`/api/*` paths and `data.error` parsing).
- Vercel deployment root is read-only (`/tmp` only for ephemeral JSON fallback); configure `MONGODB_URI` in Vercel for durable persistence.

## Known Issues
- Live MongoDB integration tests not yet run against a provisioned `MONGODB_URI`.
- Payment gateway & email/SMS/push providers deferred pending PRD Section 22 commercial/provider selection.

## Next Actions
- Provision `MONGODB_URI` & `JWT_SECRET` in `.env` / Vercel and set `DEMO_AUTH_MODE=false` when ready for production auth.
- Wire external payment/notification providers once selected.

## Important Files
- `server/app.ts` — Express app setup, security headers, CORS, route mounting, error handler
- `server.ts` — Local dev/prod HTTP server + Vite middleware
- `api/index.ts` — Vercel serverless function export
- `server/config/database.ts` — MongoDB/JSON repository selector
- `server/services/*` — Core business logic & transaction orchestration
- `docs/API_CONTRACT.md`, `docs/BUSINESS_RULES.md`, `docs/DECISIONS.md` — Specs & decisions
