# Deploy on Vercel + remaining steps

## What changed for Vercel
Vercel is serverless: no long-running server, filesystem is ephemeral.
The app now exports a serverless handler (`api/index.ts`), routes everything
to it (`vercel.json`), stores state in Upstash Redis when configured, and
exposes `/api/cron/run-due` for Vercel Cron.

## Deploy steps (Akash)
1. Vercel dashboard → Add New Project → import `AkashBeats/clinic-agent`.
   Framework preset: Other. No build command needed.
2. Create a free Upstash Redis database (Vercel Marketplace → Upstash) and
   link it, or paste its REST URL/token as env vars below.
3. Set environment variables in Vercel (Production):
   - `OWNER_PASSWORD` (strong), `SESSION_SECRET` (long random), `CRON_SECRET`
   - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
   - LLM vars (below), WhatsApp vars (below)
4. Deploy. Open `https://<project>.vercel.app/dashboard` and `/onboard`.
   Check `/health` returns ok and auth true.

## Which LLM
The code is provider-agnostic (OpenAI-compatible API) and the LLM only
classifies intent; prices/slots/booking stay deterministic.
Recommended: **Gemini 2.5 Flash-Lite** — very cheap per message, fast, and
handles Tamil-English / Hindi-English mixing well.
- `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`
- `LLM_MODEL=gemini-2.5-flash-lite`
- `LLM_API_KEY=` from Google AI Studio
Alternative: OpenAI `gpt-4o-mini` with `LLM_BASE_URL=https://api.openai.com/v1`.
No key = keyword fallback still works.

## Remaining steps after deploy
1. **WhatsApp number:** decide Tech Provider vs BSP (see
   `docs/self-onboarding-research.md`). For a first test number, Meta's
   WhatsApp Cloud API test number works: create a Meta app, add WhatsApp,
   set webhook URL to `https://<project>.vercel.app/webhook/whatsapp`,
   verify token = `WHATSAPP_VERIFY_TOKEN`, then set
   `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`.
2. **Templates:** submit reminder and review-request templates for approval
   (needed to message patients outside the 24-hour window).
3. **Cron:** `vercel.json` runs due jobs daily at 03:00 UTC (08:30 IST).
   Vercel Hobby allows daily cron only; hourly reminders need Pro or an
   external cron hitting `/api/cron/run-due` with the CRON_SECRET.
4. **Domain:** add a custom domain in Vercel when ready (optional for pilot).
5. **Clinic pilot:** onboard via `/onboard`, demo, then concierge-connect
   the clinic's number. Outreach only with Akash's approval.
