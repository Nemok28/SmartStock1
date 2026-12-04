# SmartStock

Multi-business pre-order marketplace and demand-based inventory management platform.

## Tech Stack
- **Frontend:** React 19, Vite 8, Tailwind CSS 4
- **Backend:** Node.js, Express 4, TypeScript (modular monolith)
- **Database:** MongoDB (Mongoose) when `MONGODB_URI` is set, with JSON store fallback (`data/smartstock.json` locally, `/tmp` on Vercel)
- **Deployment:** Vite static frontend + Vercel Serverless Function (`api/index.ts`)

## Requirements
- Node.js 22+
- Optional: MongoDB connection URI (`MONGODB_URI`)

## Installation & Environment Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` (or `.env.local`) and configure values:
   - `MONGODB_URI` (optional; omit to use the local JSON store)
   - `JWT_SECRET` (required in production when `DEMO_AUTH_MODE=false`)
   - `DEMO_AUTH_MODE` (`true` by default for UI role switching; set `false` for strict JWT auth)

## Running Locally
```bash
npm run dev
```
Open `http://localhost:3000`.

## Testing & Verification
```bash
npm run lint
npm test
npm run build
```

## Project Structure
- `api/index.ts` — Vercel Serverless Function entry point
- `server.ts` — Local dev / Node HTTP server entry point
- `server/` — Backend layers (`config`, `constants`, `models`, `repositories`, `middlewares`, `validators`, `services`, `controllers`, `routes`, `utils`, `app.ts`)
- `src/` — React frontend
- `tests/` — Unit and integration tests
- `docs/` — Persistent project context, PRD requirements, API contract, DB design, business rules, and ADRs
