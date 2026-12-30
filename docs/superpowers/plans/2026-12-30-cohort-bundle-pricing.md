# Plan: bundle pricing for Verano 2027

Spec: `docs/superpowers/specs/2026-12-30-cohort-bundle-pricing-design.md`.
ADR: `docs/adr/2026-12-30-cohort-bundle-pricing.md`.

Write each test before the code that it covers.

## 1. Engine

- Add types in `src/types/bundlePricing.ts`.
- Add the pure engine in `src/lib/billing/bundlePricing/`: evaluation, split, month charges, quote, drop-in dates, validation, error messages.

## 2. Schema

- Add `supabase/migrations/283_cohort_bundle_pricing.sql`.
- Add one plan per database, the guard on `registrations`, the sync trigger, and atomic RPCs.
- Validate the SQL on the local stack. Then apply it with `npm run sql:apply-migration:all-tenants:pg`.

## 3. Server adapters

- Add loaders and writers in `src/lib/billing/bundlePricing/server/`.

## 4. Monthly billing

- Carry month charges as tagged plans into `buildStudentMonthlyPaymentsRow` and `resolveSectionPlanMonthlyAmount`.
- Wire every loader that reads student amounts.
- Block annual settlement for the cohort with the plan.

## 5. Registration

- Quote and store the bundle in `/register`, `/i`, and the admin create dialog.
- Add the context provider, `useBundleSectionPicker`, and the Web and PWA pickers.

## 6. Payment and enrollment

- Check the quote before checkout.
- Capture through `acceptRegistrationLead` and one atomic RPC.
- Route requote and revert paths to the bundle code.

## 7. Staff screens

- Add the quote block to the funnel panel and the PWA sheet.
- Add the `pricing` tab and the agreement control in the student billing tab.
- Add drop-in bookings to the pricing tab and the attendance view.

## 8. Copy, docs, seed

- Add copy in `en`, `es`, and `pt`.
- Write the ADR.
- Write `supabase/seeds/espaciozenit/verano_2027.sql`. Do not run it before deploy.

## 9. Verify

- Run Vitest, typecheck, lint, and one Playwright flow on the isolated stack.
- Commit on `main`.
