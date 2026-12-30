# VelocityX V2.0 — Deployment Guide

- **Platform:** Vercel (Free Tier)
- **Framework:** Vite (`npm run build` → `dist/`)
- **SPA Routing & Caching:** Configured in `vercel.json` (immutable cache for `/assets/*`, `application/wasm` MIME type header for Rapier 3D).
- **Optional Global Leaderboard Env Vars:**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - Never commit or expose `SUPABASE_SERVICE_ROLE_KEY`.
  - Apply `supabase/migrations/001_velocityx_leaderboard.sql` only to a dedicated VelocityX Supabase project.