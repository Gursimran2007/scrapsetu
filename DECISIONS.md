# DECISIONS

Unspecified details resolved with industry-standard defaults, per the build
rules. Newest entries at the bottom.

## M0 — Scaffold

- **Next.js 16 (App Router)**: spec says "Next.js 14+"; the current stable
  major is 16. Notable consequences: `proxy.ts` replaces `middleware.ts`,
  request APIs (`cookies()`, `params`) are async, Turbopack is the default
  bundler.
- **Locale handling**: next-intl *without* i18n routing. Locale is stored in a
  cookie (`scrapsetu_locale`) and toggled in the UI — public SEO pages
  (landing, price index, market browse) are indexed in English at canonical
  URLs; the authed app is fully bilingual. Avoids duplicate-content SEO issues
  and keeps URLs stable for traders sharing links.
- **Admin role**: stored in JWT `app_metadata.app_role = 'admin'` (set by the
  seed script / ops tooling via service role), not as a row flag. It is
  tamper-proof (users cannot edit their own app_metadata), works in RLS via
  `auth.jwt()`, and needs no extra table. §6 has no admin table; this is the
  standard Supabase pattern.
- **Admin UI language**: English-only. §8/§M6 require EN+HI for user-facing
  strings; the admin console is an internal ops tool.
- **Database types**: hand-maintained `lib/database.types.ts` mirroring the
  migrations (generated types require a live/local Supabase instance, and
  neither Docker nor a linked project is available in the build environment).
  Shape matches `supabase gen types typescript` so it can be regenerated later.
- **Dev environment**: no Docker on the build machine, so no `supabase start`
  local stack. The app targets a Supabase cloud project; `.env.local` ships
  with placeholders so `pnpm build` succeeds before configuration.
- **Subcategory modelling**: §3's three-level taxonomy (Category → Subcategory
  → Grade) is modelled as `material_categories` + a nullable `subcategory`
  text column on `material_grades`. Only Non-Ferrous uses subcategories and
  routes only need category + grade (`/market/[category]/[grade]`), so a third
  table adds joins without value.
- **Deal state machine states**: §5's `renegotiated` and `admin_resolved` are
  modelled as real states (not just transitions) so the audit timeline shows
  them explicitly. Terminal states: `closed`, `cancelled`, `cancelled_refund`.

## M2 — Taxonomy, listings, public market

- **Taxonomy seeded via `pnpm seed`, not migrations**: migrations stay
  schema-only; the idempotent seed upserts §3 exactly (by slug), so re-running
  is safe and admins can extend grades later without migration conflicts.
- **PCB Scrap split into three grades** (High/Medium/Low) — §3 lists
  "PCB Scrap (high/medium/low grade)" as one line; separate grades are what
  buyers actually quote against.
- **Units**: plastics, e-waste, crumb rubber and textiles trade in KG;
  metals/paper/tyres in MT (matches §11's demo price ballparks).
- **Listing photos bucket is public**: listing previews are public by design
  (§1 anonymous browsing); KYC documents remain in the private bucket. What
  stays masked is identity/address, which is column-level (public queries
  never select those columns).
- **Public pages render dynamically (SSR), not ISR**: the app-wide locale
  cookie (next-intl) marks every request dynamic, which disables
  static-generation for /prices despite `revalidate`. Content and SEO tags are
  unaffected; page data fetches are resilient to an unconfigured database.
  Revisit in M7 if Lighthouse requires it (e.g. edge caching headers).
- **Price editor prefills from the latest published day** so the daily ops
  flow is "adjust yesterday's numbers", not re-key the whole grid (§ appendix:
  update daily by calling 5 dealers).

## M3 — RFQs, matching, quotes

- **Quotes are symmetric offers**: "buyer requests a quote on a listing" is
  modelled as the buyer sending an opening offer (price/qty/terms) to the
  seller — one mechanism covers listing-quotes, RFQ-quotes and counters
  (direction flips, `parent_quote_id` keeps history). Simpler than a separate
  "quote request" object and matches how traders actually negotiate.
- **Buyer/seller derivation**: seller = listing owner for listing-rooted
  chains, buyer = RFQ owner for RFQ-rooted chains, regardless of who sent the
  final accepted version.
- **Manual match sends targeted invitations** (new_rfq_match to the seller,
  new_listing_match to the buyer) rather than force-creating a deal — a deal
  requires an agreed price, which only a quote acceptance provides. The §4
  "deal room invitation" is interpreted as this nudge pair.
- **Quote expiry is enforced lazily** (checked at read/accept time and marked
  expired on touch) instead of a sweeper job; a bulk sweep is noted in
  PHASE2.md.
- **RFQ visibility**: active RFQs are readable by any *verified* business
  (buyer identity still masked in the UI) so sellers can browse open demand —
  required for the "quote on an RFQ" flow and the appendix's field-sales
  motion ("a mill wants 200MT HMS this month — quote on it").

## M4 — Deal lifecycle

- **`weighed → qc_pending` and `qc_passed → settlement_pending` are automatic
  system transitions**, recorded as separate audit events so the timeline
  shows the §5 chart verbatim.
- **Virtual account ref is assigned at deal creation** (created →
  advance_pending fires immediately after quote acceptance) via the
  PaymentProvider adapter, so buyers see payment instructions from second one.
- **Chat masking also strips emails**, not just phone patterns — same
  disintermediation vector, trivially cheap to cover. Warning shown to sender;
  original text is never stored.
- **Amounts recalc only outside the 2% tolerance** (spec: flag + recalc when
  |actual − agreed| > 2%); within tolerance the agreed amounts stand.
- **Optimistic concurrency**: state updates are guarded by
  `eq(state, expected)` so two simultaneous transitions can't both win; the
  loser gets "deal changed state meanwhile".
- **Deal writes are service-role only**; parties never write deals/events/
  payments directly. The §5 actor rules are enforced by the machine in
  `performTransition`, which is the single write path.

## M5 — Payments & admin ops

- **Settlement auto-closes the deal** (settled → closed as a system event)
  and fires rating_request to both parties — §5 puts ratings on closed deals,
  and holding deals in `settled` limbo adds an ops step with no benefit. The
  `settled` state remains visible in the audit trail.
- **Deal-sourced price points** record the effective per-unit price (post
  weighbridge/dispute revisions) against the listing city (or RFQ delivery
  city), min = max, source='deal', identities excluded (§6).
- **Refund resolution refunds the recorded advance** (the only money the
  escrow holds in the MVP manual flow).
- **Commission rate capped at 10%** in the per-deal editor as a fat-finger
  guard (default 3%, spec range 2–4%).

## M6 — Notifications, i18n, ratings

- **Notification inbox stores template_key + payload, not rendered text** —
  messages render in the viewer's *current* locale, so flipping the language
  flips history too.
- **listing_expiring warnings** fire from a daily Vercel cron
  (3-day lookahead, deduped per listing via payload containment).
- **Locale preference** persists to `user_metadata.locale` on toggle (drives
  the notification-channel language) while the cookie drives SSR rendering.
- **Ratings** are once-per-party per deal (DB unique), only on closed deals,
  written via service role after party/state validation; profile aggregates
  are maintained by a DB trigger so they can't drift.

## M7 — Tests, seed, docs

- **E2E strategy**: Playwright specs run against a configured + seeded
  Supabase using its *test phone numbers* feature (fixed OTP via
  E2E_TEST_OTP) — real SMS is never needed. Suites self-skip when the
  environment isn't configured (e.g. fresh clone with placeholder env), so
  `pnpm test:e2e` is always safe to run. This sandbox has no Docker/Supabase,
  so the smoke pack is verified here at the type/lint level only.
- **Seed idempotency for trading data**: demo listings/RFQs/quotes/deals are
  wiped (FK-safe order) and re-created each run, so the two mid-lifecycle
  demo deals reset to `qc_pending`/`disputed` — re-running the seed restores
  the demo script after you've driven deals forward.
- **Signup E2E**: covered by the KYC-gating assertions inside the happy path
  (fresh-account signup→KYC was cut from the automated pack because creating
  unlimited fresh *test* phone numbers requires dashboard changes per run;
  the onboarding flow itself is exercised by the seeded accounts' data and
  unit-tested validation).
