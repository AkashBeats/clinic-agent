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
- Demo HTTP server with a fictional clinic (SmileCare Dental, Anna Nagar, Chennai).
  No WhatsApp, LLM or payment integration connected yet; no real patient data.
- 9 tests passing: price, booking, double-booking, urgency, FAQ, fallback,
  follow-up, metrics/CRM, config editing and validation.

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
1. PostgreSQL schema (multi-tenant) + clinic onboarding config.
2. WhatsApp Business Platform via a BSP, clinic's own number, template approval.
3. LLM intent layer with Tamil-English / Hindi-English test phrases.
4. Owner dashboard, scheduler jobs, monthly results report.
5. Demo video, Chennai clinic list, outreach only with Akash's approval.
