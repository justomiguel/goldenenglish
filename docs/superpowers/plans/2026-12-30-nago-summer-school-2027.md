# Plan — Nagô summer school 2027, short registration, live document lookup

Spec: `docs/superpowers/specs/2026-12-30-nago-summer-school-2027-design.md`.

## 1. Live document lookup and one-page form (Decision C, first half of B)

1. Pure module `src/lib/register/registerDocumentPrefill.ts`: lookup key with a 6 character minimum, apply a match, clear a match. Tests first.
2. `src/lib/register/registrationLookupRateLimit.ts`: limit per tenant and IP. Tests first.
3. `lookupRegistrationStudentAction` applies the limit and returns `lookup_rate_limited` or `lookup_unavailable`.
4. `explainCodedFailure` in `src/lib/errors/revealFailureCode.ts`: one sentence per code. An unknown code shows the raw code.
5. Hook `src/hooks/useRegisterDocumentLookup.ts`: 500 ms pause, blur, stale guard, retry after a failure, `settle` for submit.
6. `RegisterForm` keeps one page. Remove `RegisterDniStep`, `continueRegistrationDni`, and the extras step. Contact and tutor fields become controlled.
7. `useRegisterDniDraft` keeps the document only. The old stored shape still loads.
8. `publicRegistrationInputFromFormData` and `resolveAndStampTenantExtras`: an empty Nagô pack is valid. A sent pack is still validated.
9. Update unit tests and the E2E helpers.

## 2. Optional ficha (second half of B)

1. Migration `284_profiles_student_ficha.sql`: `student_ficha`, `student_ficha_updated_at`, `student_ficha_updated_by`. No SELECT grant on `student_ficha`. A linked minor cannot edit it.
2. Loader and save action with one authorization rule: the adult student, the linked tutor, or an admin.
3. The save rejects a partial pack and names the field.
4. Shared form from the Nagô pieces, mounted on the profile (Web and PWA), the ward edit page, and the admin student ficha.
5. On accept, a lead with extras copies them to the profile.

## 3. Summer seed (Decision A)

1. Fixture test for the tiers, the AM and PM mix, and the same-week overlap.
2. `supabase/seeds/nago/verano_2027.sql` with the Nagô guard, one transaction, idempotent.
3. Seed test for the guard and the values.

## 4. Release

1. Changelog row in `supabase/pulsar-migrations/`.
2. `npm run check:institute-hardcode`, lint, typecheck, Vitest, and the changed flow in the browser.
3. Commit spec, plan, ADRs, and code together. Leave `2026-12-30-register-pay-choices-layout-design.md` out: it belongs to another task.
4. Apply the migration to every institute before the new code is deployed. Run the seed on the Nagô database only after the short form is live, because the old form still asks for the full ficha.
5. Push and deploy only when the user asks.
