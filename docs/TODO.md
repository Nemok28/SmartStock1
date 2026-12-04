# SmartStock — Backend TODO

- [x] Inspect PRD, architecture diagram, frontend, and existing backend
- [x] Create `/docs` persistent AI context system
- [x] Implement `server/config/` (`env.ts`, `database.ts`, `logger.ts`), `server/constants/domain.ts`, and `server/utils/`
- [x] Implement `server/models/schemas.ts` and dual repositories (`jsonRepository.ts`, `mongoRepository.ts`)
- [x] Implement `server/middlewares/` (`auth.ts`, `rbac.ts`, `rateLimit.ts`, `validate.ts`, `errorHandler.ts`)
- [x] Implement `server/validators/schemas.ts`
- [x] Implement `server/services/` (`auth`, `marketplace`, `order`, `business`, `inventory`, `admin`)
- [x] Implement `server/controllers/` and `server/routes/`
- [x] Wire `server/app.ts` and verify `server.ts` + `api/index.ts`
- [x] Add unit & integration tests under `tests/` and verify `npm test`, `npm run lint`, `npm run build`
- [x] Update `README.md` and finalize `/docs/TODO.md`
- [!] Payment gateway live provider integration — deferred pending PRD Section 22 commercial & provider selection
- [!] Email/SMS/Push external provider integration — deferred pending provider selection
- [!] Run live MongoDB integration tests against a provisioned `MONGODB_URI` instance
