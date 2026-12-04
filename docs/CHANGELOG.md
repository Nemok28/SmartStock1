# SmartStock — Changelog

## [2026-12-04]
### Added
- Separate direct `Log in` and `Register` modals (`src/components/AuthModals.tsx`) and buttons across Customer, Business, and Admin portals, wired to JWT endpoints with `localStorage` session persistence and seeded demo login support (`SmartStock123!`).
- Active Pickup & Delivery toggling across mobile/desktop headers, Marketplace, Seller Profile, and Product Detail configurator.
- Created persistent `/docs` context system (`CONTEXT.md`, `MEMORY.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Modular backend architecture under `server/` (`config`, `constants`, `models`, `repositories`, `middlewares`, `validators`, `services`, `controllers`, `routes`, `utils`).
- JWT authentication (`/api/auth/*`), `scrypt` password hashing, rate limiting, security headers, and centralized error handling.
- Added `GET /api/marketplace` (search/filter/sort/pagination), `GET /api/orders`, `PATCH /api/business/profile`, `PATCH /api/business/enquiries/:id`, and `GET /api/business/reports`.
- Dual persistence layer supporting MongoDB (`MONGODB_URI`) and JSON repository fallback.
- Unit and integration tests under `tests/`.

### Fixed
- Business-initiated order cancellation (`cancelled`) now releases capacity slots, restores ready-stock/inventory reservations, logs `release` stock movements, and refunds paid orders via shared `orderRelease.ts`.

### Changed
- Preserved `/api/*` compatibility for `src/api.ts` while aliasing `/api/v1/*`.
- Updated `.env.example` with backend security and database variables.

## [2026-12-03]
### Added
- Vercel serverless entry (`api/index.ts`), `vercel.json` rewrites, and `os.tmpdir()` fallback in `server/store.ts`.

### Fixed
- Resolved `esbuild` peer dependency conflict in `package.json` and `vite.config.ts` `__dirname` warning.
