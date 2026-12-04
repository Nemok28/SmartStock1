# SmartStock — Deployment Guide

## Environment Variables (see `.env.example`)
- `PORT` — HTTP port for local/Node server (default `3000`)
- `NODE_ENV` — `development` | `production` | `test`
- `MONGODB_URI` — Optional MongoDB connection string; if omitted, falls back to JSON persistence
- `JWT_SECRET` — Secret used to sign HS256 JWTs (required in production when `DEMO_AUTH_MODE=false`)
- `JWT_EXPIRES_IN_SECONDS` — Access token TTL in seconds (default `86400`)
- `DEMO_AUTH_MODE` — `true` (default in dev/preview) to allow `x-user-id` role switching; set `false` for strict JWT-only production
- `CORS_ORIGIN` — Comma-separated allowed origins (defaults to `*` in dev)
- `GEMINI_API_KEY` — Optional AI Studio runtime variable
- `APP_URL` — Public application URL

## Commands
- `npm install` — Install dependencies
- `npm run dev` — Run local Express + Vite dev server (`tsx server.ts`)
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run build` — Build frontend into `dist/`
- `npm test` — Run unit & integration test suites
- `npm start` — Run Node production server (`node server.ts`)

## Vercel Deployment
- `vercel.json` builds `dist/`, rewrites `/api/(.*)` to `/api` (`api/index.ts`), and falls back SPA routes to `/index.html`.
- `GET /api/health` reports service status and active persistence backend (`mongodb` or `json`).
- Without `MONGODB_URI`, Vercel uses ephemeral `/tmp/smartstock-data/smartstock.json`; configure `MONGODB_URI` in Vercel Environment Variables for durable production persistence.
