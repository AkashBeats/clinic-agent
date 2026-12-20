# Clinic Agent

WhatsApp agent for dental clinics in Chennai: instant after-hours replies,
appointment booking, reminders, one gentle follow-up, Google review requests,
and staff handoff for anything urgent or confusing.

Target: ₹50,000/month = 10 clinics at ₹4,999/month (pilot: ₹9,999 setup + ₹2,999/month).

## Status — Day 1 (20 Dec 2026)
- Deterministic agent core: FAQ from clinic config, booking state machine,
  slot-conflict protection, urgent handoff, lead logging, reminder/review templates.
- Multi-tenant PostgreSQL schema (`db/schema.sql`), clinic config editing with
  validation, dashboard metrics (bookings, enquiries, handoffs, time saved with
  method shown), CRM pipeline rows.
- Owner dashboard page at `/dashboard` with patient chat demo, metric cards,
  CRM table and clinic settings; APIs at `/api/dashboard` and `/api/clinic/config`.
- Persistence (leads, bookings, config, jobs survive restart), owner login
  protecting dashboard APIs, WhatsApp Cloud API webhook (verification,
  signature check, inbound parsing, outbound send), LLM intent layer with
  keyword fallback, reminder/follow-up/review job scheduler, onboarding page
  at `/onboard`, CRM stage updates and CSV export, Docker + CI.
- Fictional demo clinic (SmileCare Dental, Anna Nagar, Chennai). WhatsApp and
  LLM activate when credentials are set in `.env` (see `.env.example`);
  no payment integration; no real patient data.
- 14 tests passing, plus live smoke tests: auth, booking, webhook, CSV,
  restart persistence.

## Run
```sh
npm test
npm start
# GET  http://localhost:3000/health
# POST http://localhost:3000/demo/message  { "sessionId": "demo", "text": "cleaning price?" }
```

## Architecture
- `src/clinic.ts` — per-clinic config (prices, hours, slots). Prices live only here.
- `src/agent.ts` — conversation state machine + guardrails. The LLM layer will map
  messy phrasing to these intents; it will not invent prices or slots.
- `src/store.ts` — in-memory store for demo/tests; PostgreSQL in production,
  same interface.
- `src/server.ts` — demo HTTP server. WhatsApp BSP webhook adapter comes next.

## Platform direction
Self-onboarding + dashboard (interactions, time saved, bookings, reviews) + CRM
pipeline, multi-tenant from the start. Concierge-onboard the first 2 pilots, then
productise onboarding. See `docs/platform-blueprint.md`.
MVP first, not all features at once; no payment integration for now.
See `docs/mvp-scope.md`.

## Next
1. Connect one test WhatsApp number (Tech Provider vs BSP decision) and set
   credentials in `.env`; template approval for reminders/reviews.
2. Deploy (Docker) behind a domain with HTTPS; set OWNER_PASSWORD.
3. PostgreSQL wiring when clinic count grows (schema in `db/schema.sql`).
4. Demo video, Chennai clinic list, outreach only with Akash's approval.
