# PHASE 2 BACKLOG

Not built in the MVP (per §13 of the build spec). Each item lists the seam in
the current codebase where it plugs in.

## Payments
- **Live Razorpay escrow / Route** — implement `RazorpayProvider` in
  `lib/payments/provider.ts` (Smart Collect virtual accounts per deal,
  webhook → `recordInbound` on `va.credited`, RazorpayX payout on settle).
  The whole money flow already goes through the `PaymentProvider` interface;
  UI and state machine need no changes.

## Notifications
- **WhatsApp production adapter (Gupshup / Meta Cloud API)** — implement
  `GupshupWhatsAppProvider` in `lib/notifications/provider.ts`. The §8
  template keys map 1:1 to approved HSM templates; EN/HI strings live in
  `lib/notifications/templates.ts`.
- **SMS production adapter (MSG91)** — implement `Msg91SmsProvider` (DLT
  flow templates), same seam.

## Logistics
- **Truck booking (Porter/Vahak-style adapter)** — new `LogisticsProvider`
  interface; hook into the `advance_paid → pickup_scheduled` transition so
  scheduling a pickup can also book a vehicle.
- **E-way bill helper** — pre-fill from deal data (GSTINs, HSN from
  `material_grades.hsn_code`, value from `deals.amounts`); attach as a
  `deal_documents` kind that already exists (`eway_bill`).

## Imports v2
- **LC workflow** — new deal sub-states or a parallel checklist per deal;
  `lc_copy` document kind already exists.
- **PSIC / customs document checklists** — checklist table keyed by deal,
  surfaced in the deal room for `is_import` listings.
- **Multi-currency USD quotes** — add `currency` to quotes/deals; keep INR
  settlement with a captured FX rate.
- **Freight estimate** — port-to-plant estimate on import listings.

## Financing
- **Credit / invoice financing via NBFC partner** — `FinancingProvider`
  adapter; underwriting inputs already exist (deal history, ratings,
  settled GMV per business).

## Data
- **Automated price index** — settled deals already append `price_points`
  (source='deal'); Phase 2 blends them with the admin index and widens city
  coverage. No scraping.

## Apps & marketplace expansion
- **React Native app for buyers/sellers** — the server actions are the API
  surface; consider extracting REST/RPC endpoints for mobile.
- **EPR credit marketplace module** — new vertical on the same
  business/KYC/deal rails.
- **GST invoice auto-generation** — invoice PDF from deal + business data on
  settlement; `invoice` document kind already exists.

## Build notes / nice-to-haves discovered during MVP
- ISR for `/prices` (currently SSR because the locale cookie marks requests
  dynamic — see DECISIONS.md M2); consider edge caching or a locale-free
  public layout if Lighthouse demands it.
- Quote expiry sweep (cron marking stale `pending` quotes `expired` in bulk;
  today expiry is enforced lazily at read/accept time).
- Rate-limiting middleware for quote spam beyond Supabase's built-in OTP
  limits (§10 mentions quote endpoints; consider Upstash ratelimit in
  `proxy.ts`).
- Realtime timeline updates in the deal room (chat is realtime; the state
  timeline refreshes on navigation).
