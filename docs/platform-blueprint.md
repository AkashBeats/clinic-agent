# Platform Blueprint — Clinic Agent as a Self-Onboard CRM Platform

Akash's direction (20 Dec 2026): build it as a platform, easy/self onboarding,
with a dashboard showing interactions, time saved and customer advantage, and
CRM features for the clinic.

## Verdict
Yes — this is the right end state, and it changes pricing power. A WhatsApp bot
is a ₹2,999/month tool; a platform that shows bookings, saved staff time, reviews
and a patient pipeline is a ₹4,999/month system clinics keep. But sequence matters:
concierge-onboard the first 2 pilot clinics by hand, learn where they get stuck,
then turn those exact steps into self-onboarding. Building full self-serve before
any clinic has used it risks polishing the wrong flow.

## Platform modules
1. **Self-onboarding wizard (target: under 15 minutes)**
   - Sign up → clinic name, area, address, Google review link
   - Services and prices (pre-filled dental templates, editable)
   - Working hours, slot length, chairs/doctors, holidays
   - Connect WhatsApp number via BSP embedded signup; verify with OTP
   - Test chat with their own config before going live
   - Invite staff (owner / receptionist / doctor roles)
   - Choose plan and pay (UPI/card, Akash's gateway)
2. **Agent** — FAQ, booking, reminders, follow-up, review requests, handoff.
   Per-clinic config from onboarding; no code change per clinic.
3. **Dashboard (the renewal screen)**
   - Today: bookings, new enquiries, handoffs needing staff
   - This month: conversations handled, after-hours enquiries captured, bookings,
     no-show rate, reviews requested/collected, response time
   - Time saved: conversations handled × agreed average minutes per manual reply
     (show the assumption on screen; honesty keeps trust)
   - Revenue advantage: bookings attributed to after-hours/follow-up, shown as an
     estimate with the method visible, never as a guaranteed figure
4. **CRM**
   - Patient list with source, treatment interest, last contact, consent status
   - Pipeline: Enquiry → Booked → Visited → Review asked → Repeat due
   - Conversation inbox with staff takeover (agent pauses when staff replies)
   - Follow-up tasks, recall campaigns (e.g. 6-month cleaning) with consent + templates
   - Notes per patient; export to CSV
5. **Admin (Akash)** — all clinics, usage, LLM/WhatsApp costs per clinic, billing
   status, error/handoff alerts, impersonate-for-support with audit log.

## Architecture changes from Day 1 core
- Multi-tenant from the start: clinic_id on every table, row-level checks in API.
- Auth: email/OTP login, role-based access, staff invites.
- PostgreSQL: clinics, users, patients, conversations, messages, appointments,
  leads, campaigns, billing. Redis/BullMQ for reminders and campaigns.
- WhatsApp via BSP with embedded signup where available; fallback assisted setup.
- Audit log for staff takeover, config changes and data exports.
- Privacy: patient consent flags, data retention setting, export/delete per clinic,
  no medical diagnosis, minimal health data stored.

## Build sequence
- Phase 1 (now): agent core + demo + concierge pilots. Dashboard = simple owner view.
- Phase 2 (after 2 pilots): onboarding wizard, CRM pipeline, inbox takeover,
  time-saved metrics, billing.
- Phase 3 (5–10 clients): recall campaigns, multi-doctor/chair calendars,
  referrals, second niche (skin/physio/coaching) reusing the same platform.

## Pricing with platform
- Pilot: ₹9,999 setup + ₹2,999/month (first 2, concierge onboarding)
- Standard: ₹19,999 setup (waived/reduced for self-onboard) + ₹4,999/month
- 10 standard clinics = ₹49,990/month recurring — Akash's ₹50k target.
