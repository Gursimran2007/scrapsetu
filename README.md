# ScrapSetu

**India's managed B2B marketplace for scrap & recycled materials.**
RFQ → quote → deal → escrow → pickup → weighbridge → quality check →
settlement. Contacts stay masked until a deal is confirmed; every state
change lands on an audit trail. Revenue = 2–4% commission per settled deal.

Built mobile-first for traders on Android phones on patchy networks.
English + हिन्दी throughout the app.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), TypeScript strict |
| UI | Tailwind CSS 4, shadcn/ui, lucide icons |
| Data & Auth | Supabase (Postgres + RLS, phone-OTP auth, Storage, Realtime) |
| Validation | Zod on every form and every server action |
| i18n | next-intl (EN/HI, cookie + per-user persistence) |
| Notifications | Adapter: dev console + in-app inbox (Gupshup WhatsApp / MSG91 SMS stubs) |
| Payments | Adapter: manual recorded escrow (Razorpay stub) |
| Tests | Vitest (state machine, GSTIN, masking, money math) + Playwright smoke pack |
| Deploy | Vercel + Supabase cloud |

## Quick start

```bash
pnpm install

# 1. Create a Supabase project → https://supabase.com/dashboard
# 2. Copy env template and fill in your project's values
cp .env.example .env.local

# 3. Apply migrations (SQL editor or CLI, see "Supabase setup" below)
# 4. Seed taxonomy, price index and demo data
pnpm seed

pnpm dev        # http://localhost:3000
```

All commands:

```bash
pnpm dev        # dev server
pnpm build      # production build (includes typecheck)
pnpm start      # serve the production build
pnpm lint       # eslint
pnpm typecheck  # tsc --noEmit
pnpm test       # unit tests (Vitest)
pnpm test:e2e   # Playwright smoke pack (needs configured Supabase, see Testing)
pnpm seed       # idempotent: taxonomy + 7-day price index + demo data
```

## Supabase setup

1. **Create a project**, then in *Project Settings → API* copy:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only)
2. **Enable phone auth**: *Authentication → Providers → Phone*. For
   development, add **test phone numbers** with a fixed OTP
   (*Authentication → Providers → Phone → Test phone numbers*), e.g. map the
   demo phones below to OTP `123456` — no SMS provider needed. For
   production, connect an SMS provider (Twilio/MessageBird/Vonage) there.
3. **Run migrations** in order from `supabase/migrations/` (SQL Editor →
   paste each file, or `supabase db push` with the CLI after
   `supabase link`). They create all tables, enums, RLS policies, storage
   buckets (`business-docs`, `listing-photos`, `deal-docs`) and realtime
   publications.
4. **Seed**: `pnpm seed` (idempotent, safe to re-run). Prices and demo rows
   are clearly marked demo data.

### Demo credentials (created by `pnpm seed`)

Configure these as Supabase **test phone numbers** with a fixed OTP to sign
in without SMS:

| Phone | Who | Role |
|---|---|---|
| `+91 98100 00000` | Deal desk | **admin** (JWT `app_metadata.app_role`) |
| `+91 98100 00001` | Shakti Steels Ludhiana (mill) | buyer |
| `+91 98100 00002` | GreenPoly Recyclers Ahmedabad | buyer |
| `+91 98100 00003` | Bharat Metal Traders, Delhi | seller |
| `+91 98100 00004` | Sai Scrap Solutions, Mandi Gobindgarh | seller |
| `+91 98100 00005` | Coastal Polymers & Paper Mart, Chennai | buyer + seller |
| `+971 50 000 0006` | Gulf Metals FZE, Dubai | foreign seller (imports) |

Seeded state: full §3 taxonomy (47 grades), 7 days × 8 cities of demo
prices, 10 listings (incl. two CIF import offers), 4 RFQs, and two deals
mid-lifecycle — one at `qc_pending`, one `disputed` — so `/admin/deals`
demos the pipeline immediately.

## Architecture

```
app/
  (public)/        landing, /prices (SEO price index), /market browse,
                   masked /listing/[id], sign-in, about/contact/terms/privacy
  onboarding/      business profile wizard (Indian GSTIN / foreign exporter)
  app/             authed: dashboard, listings, RFQs, quotes, deals (deal
                   room: timeline, realtime chat, docs), notifications, profile
  admin/           ops desk: KYC queue, manual match, deal pipeline kanban,
                   deal controls (advance/settle/disputes/overrides), price
                   editor, taxonomy, businesses, metrics
  actions/         server actions — every mutation validates with Zod and
                   enforces role + state rules server-side
  api/cron/        listing auto-expiry (Vercel cron)
lib/
  deal-machine.ts  §5 state machine — the single source of truth
  deal-transitions.ts  the only write path for deal state (audit + notify)
  deal-amounts.ts  gross/advance/commission/net + weighbridge revision
  contact-masking.ts   §4 chat filter (phones incl. obfuscations, emails)
  gst/             GSTIN checksum validation + verification adapter
  notifications/   templates (EN/HI) + provider adapter + inbox writer
  payments/        PaymentProvider adapter (manual escrow / Razorpay stub)
  matching.ts      SQL matching fan-out (same-state first)
supabase/migrations/  schema, RLS, buckets, realtime — numbered, run in order
scripts/seed.ts       idempotent seed (taxonomy → prices → demo data)
messages/{en,hi}.json all user-facing strings
```

**Security model**: RLS on every table. Public pages select only masked
columns; business identity/contact are never in those queries. Deal state
changes go exclusively through `performTransition` (service role) after the
§5 machine validates the actor and transition; RLS blocks direct client
writes to deals/events/payments. Admin = JWT `app_metadata.app_role`
(tamper-proof, checked by `public.is_admin()` in RLS and `requireAdmin()`
in layouts/actions). KYC columns are trigger-protected against
self-approval. Chat is filtered server-side before insert.

## Adapter swap guide (§9)

| Adapter | Interface | Dev impl | Production |
|---|---|---|---|
| Notifications | `NotificationProvider` in `lib/notifications/provider.ts` | console + in-app inbox | implement `GupshupWhatsAppProvider` or `Msg91SmsProvider`, set `NOTIFICATION_PROVIDER=gupshup\|msg91` + keys |
| Payments | `PaymentProvider` in `lib/payments/provider.ts` | `ManualEscrowProvider` (admin-recorded) | implement `RazorpayProvider` (Smart Collect + payouts), set `PAYMENT_PROVIDER=razorpay` + keys |
| GST verification | `GstVerificationProvider` in `lib/gst/provider.ts` | format + checksum | implement `GstApiProvider` against your GST API vendor, set `GST_VERIFICATION_PROVIDER=api` + key |

Every event still lands in the in-app inbox regardless of channel.

## Testing

**Unit (no external services):**

```bash
pnpm test
```

Covers the §5 state machine (happy path, dispute branch, cancellation and
actor rules), GSTIN checksums, contact masking (spaced/dashed obfuscations,
emails, price false-positives) and INR/deal money math.

**E2E smoke pack (Playwright):** needs a configured + seeded Supabase, and
the demo phones registered as test numbers with one fixed OTP:

```bash
export E2E_TEST_OTP=123456   # the OTP you set in Supabase test numbers
pnpm test:e2e
```

- `public-masking.spec.ts` — anonymous browse; listing previews leak no
  identity/contacts; app routes redirect to sign-in.
- `happy-path.spec.ts` — listing → quote → accept → advance → pickup →
  transit → delivery → weighbridge → QC → settle → closed → rating, plus the
  chat phone-number strip check.
- `dispute-path.spec.ts` — seeded disputed deal → admin partial release →
  settlement pending, visible to both parties.

## Deploy (Vercel + Supabase cloud)

1. Push this repo to GitHub and import it in Vercel.
2. Set the env vars from `.env.example` in *Vercel → Settings → Environment
   Variables* (at minimum the three Supabase values; add `CRON_SECRET` to
   protect the cron route — Vercel sends it automatically).
3. `vercel.json` already schedules `/api/cron/expire-listings` daily at
   08:00 IST (02:30 UTC).
4. Set `NEXT_PUBLIC_SITE_URL` to your production domain (canonical/OG tags).
5. In Supabase, keep migrations applied and run `pnpm seed` once against
   production (with production env in `.env.local`) if you want the demo
   dataset there — otherwise seed only the taxonomy by commenting out the
   demo call in `scripts/seed.ts`.

## Documents

- [DECISIONS.md](DECISIONS.md) — every unspecified detail resolved during the
  build, with reasoning.
- [PHASE2.md](PHASE2.md) — deliberate non-goals and where each one plugs in.
