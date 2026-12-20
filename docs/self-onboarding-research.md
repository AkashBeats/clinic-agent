# Self-Onboarding Research — Clinic Agent Platform

Researched 20 Dec 2026. Sources are listed at the end; provider prices change
often and must be rechecked before signing anything.

## Short answer
Self-onboarding is possible, but not 100% instant. The clinic-facing parts
(account, prices, hours, staff, payment, test chat) can be fully self-serve.
The WhatsApp connection can be self-serve through Meta Embedded Signup, but
Meta still controls business verification, display-name review, template
approval (up to 24 hours) and messaging limits. Plan for "live in 15 minutes,
fully verified over the following days".

## What can be self-onboarded
Fully self-serve (we build it):
- Account signup, clinic profile, area/address, Google review link
- Services and prices from dental templates, working hours, slots, holidays
- Staff invites with owner/receptionist/doctor roles
- Test chat against their own config before going live
- Plan payment by UPI AutoPay / card subscription (e.g. Razorpay Subscriptions)
- Dashboard, CRM pipeline, inbox, reports

Self-serve with Meta in the loop:
- Connect WhatsApp number via Embedded Signup: Facebook/Meta login, create or
  select WhatsApp account, OTP verification of the number
- Coexistence: keep the WhatsApp Business app and API on the same number
  (India supported; app version and eligibility rules apply; a Solution Partner
  or Tech Provider must run the flow)
- Display name review, message template approval (up to 24 hours)
- Business verification to raise messaging limits (new portfolios start at
  250 unique customers per 24 hours outside the service window; verification
  is one path to 2,000)

Not instant / not in our control:
- Meta business verification decision time
- Template category decisions (utility vs marketing) and quality pauses
- Coexistence eligibility per number (Meta can ask for more app activity)
- Messaging limit increases (quality-based)

## Three routes to offer Embedded Signup
### A. Become a Meta Tech Provider ourselves (best long-term)
- Requirements: Meta app with WhatsApp use case, verified business, privacy
  policy, webhook endpoint, working prototype, App Review with demo videos.
- Approval grants advanced access to message for clients and manage their accounts.
- Clinics then onboard inside our platform via Embedded Signup; they own their
  number/account and usually pay Meta message fees directly.
- Onboarding cap starts around 10 new customers/week, rising later — fine for
  our 10-clinic target.
- Cost: our time + business verification. Start early; verification can take weeks.
- Needs from Akash: business name/entity details, website/domain, business email,
  documents Meta asks for (e.g. GST/registration if available).

### B. Partner with a BSP that supports Tech Providers (faster)
- Examples from research: Plivo and Twilio document a Tech Provider + BSP model;
  Gupshup offers self-serve API pricing; Indian BSPs such as Interakt, AiSensy
  and Wati sell ready platforms (useful benchmarks, but their plan fees would eat
  our ₹4,999 price if resold per clinic).
- We still register as Tech Provider; BSP handles Cloud API infrastructure,
  credit lines and Embedded Signup backend.
- Compare: per-message markup, monthly minimums, coexistence support, who owns
  the WABA/number, exit/portability, India support, INR billing.

### C. Put each clinic on an existing BSP platform (pilot only)
- Fastest for concierge pilots, but we would be configuring someone else's
  product, margins are thin, and our dashboard/CRM differentiation is lost.
- Use only if it unblocks a paying pilot while Route A/B is in progress.

## Message costs (India, Meta rates checked in research)
- Utility templates (appointment reminders): about ₹0.115 per delivered message
- Marketing templates (recall offers): about ₹0.8631 per delivered message
- Service replies: first 1,000 per number per month free, then charged
- Example: 300 reminders/month ≈ ₹35 in Meta fees. Message cost is not the
  business risk; provider plan fees and markups are. Pass Meta fees to clinics
  at actuals or bundle a fair-use allowance.

## Recommended sequence
1. Now: build platform core + onboarding wizard + dashboard/CRM (concierge mode).
2. In parallel: Akash prepares business verification assets (domain, website,
   privacy policy, business email, entity documents) and we apply as Tech Provider.
3. Pilot clinics: assisted Embedded Signup (we sit with them on a call).
4. After approval + 2 pilots: turn on true self-onboarding, keep assisted option.
5. Evaluate one BSP partner (Plivo/Gupshup/Twilio) against direct Meta on cost,
   coexistence support and portability before committing.

## Sources
- https://wabot.shop/whatsapp-tech-provider/
- https://www.twilio.com/docs/whatsapp/isv/tech-provider-program/integration-guide
- https://www.plivo.com/docs/messaging/concepts/whatsapp/resellers
- https://broadchat.in/guides/how-to-get-whatsapp-business-api-india
- https://broadchat.in/blog/whatsapp-coexistence
- https://superskope.com/blog/whatsapp-api-providers-india
- https://superlane.io/guides/whatsapp-business-api-india
- https://paymentsecuritypros.com/best-payment-gateways-saas-subscriptions-india/
