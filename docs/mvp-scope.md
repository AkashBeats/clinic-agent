# MVP Scope — Product First, Not All Features at Once

Decided by Akash on 20 Dec 2026: no Razorpay/payment integration for now
(no in-product payments), approach for WhatsApp onboarding not yet chosen,
build the core product first instead of all platform features at once.

## Build now (MVP)
1. Agent core: FAQ, booking, reminders, follow-up, review request, handoff. (Day 1 done)
2. Multi-tenant data model: clinics, patients, conversations, appointments, leads.
3. Clinic config: services/prices, hours, slots — editable without code changes.
4. Simple owner dashboard: today's bookings, new leads, handoffs, conversations
   handled, time-saved estimate with method shown.
5. Basic CRM list: patient pipeline Enquiry → Booked → Visited → Review asked.
6. Demo that a clinic owner can understand in 2 minutes.

## Explicitly later
- Razorpay / in-product payments and subscriptions (collect manually if a pilot pays)
- Full self-onboarding wizard and Embedded Signup automation
- Meta Tech Provider application / BSP partner commitment (decide after demo works;
  research saved in docs/self-onboarding-research.md)
- Recall campaigns, multi-doctor calendars, advanced analytics, second niche

## Approach for WhatsApp connection (deferred decision)
Build the agent behind a channel adapter interface so the choice does not block us:
- Demo/web chat first, then one real WhatsApp number for testing.
- Pilot clinics: assisted connection, whichever route is fastest at that time.
- Decide Tech Provider vs BSP partner after the demo and first clinic interest,
  using the research criteria: cost, coexistence support, number ownership, exit.
