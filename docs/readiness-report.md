# Readiness Report — 20 Dec 2026, 11:45 pm IST

## Verdict
- **Demo-ready: YES.** A clinic owner can be shown the full patient flow,
  dashboard metrics and CRM pipeline today.
- **Production-ready for a real clinic: NOT YET.** Gaps below are known and listed,
  not hidden.

## Evidence checked tonight
- 9/9 automated tests pass (`npm test`): price FAQ, booking, double-booking
  protection, urgent handoff without diagnosis, timings FAQ, fallback,
  follow-up logging, dashboard metrics/CRM, config editing + validation.
- Syntax check passes for every source and test file.
- Live smoke tests against the running server:
  - `GET /health` → 200
  - Invalid JSON → 400 with a clear error
  - Unknown route → 404
  - Urgent pain/swelling → staff alert + handoff lead, no diagnosis
  - Second patient choosing a taken slot → blocked, offered free slots
  - Invalid config (empty slots) → 400, config unchanged
  - Dashboard API metrics and CRM rows match the conversations that happened
- Hardening added tonight: dashboard escapes patient text before rendering,
  request body capped at 16 KB, message text capped, session store capped.

## Known production gaps (in build order)
1. **Persistence:** data is in-memory; a restart loses leads/bookings.
   PostgreSQL schema exists (`db/schema.sql`) but is not wired yet.
2. **Auth:** dashboard and config API have no login yet. Demo only, do not expose publicly.
3. **WhatsApp:** not connected. Needs Tech Provider vs BSP decision, a test number,
   webhook signature verification and approved templates.
4. **LLM layer:** deterministic keywords only; Tamil-English/Hindi-English phrasing
   needs the LLM intent layer with the same safety rules.
5. **Deployment:** no server, domain, HTTPS, backups or monitoring yet.
6. **Ownership:** done 20 Dec 2026 — pushed to Akash's private repo
   https://github.com/AkashBeats/clinic-agent (commit d56ddb4).
7. **Jobs:** reminders/follow-ups are actions, not yet a running scheduler.

## How we stay sure as we build
- Every feature lands with tests; `npm test` must stay green.
- Smoke test the live server after each change, not only unit tests.
- No clinic sees a claim we have not verified; time-saved always shows its method.
- Before any real patient data: auth, persistence, backups, consent and retention rules.
