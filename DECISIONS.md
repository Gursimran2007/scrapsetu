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
