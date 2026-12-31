# Nagô summer school 2027 and short student create

Status: approved by the user on 2026-12-30.
ADRs (write after approval):
- `docs/adr/2026-12-30-nago-summer-bundle-plan.md`
- `docs/adr/2026-12-30-nago-optional-student-ficha.md`

## Intent

Capoeira Nagô opens Escuela de Verano 2027 from 4 to 29 January in Ñuñoa. A family picks weeks and day length, sees the flyer total, and pays with Mercado Pago, bank transfer, or cash.

Creating a student asks only for the basic student data, plus tutor data when the student is a minor. The full Nagô ficha stays optional and can be filled later by the student or the tutor.

## Current state (checked 2026-12-30)

- Live register: `https://www.capoeiranago.cl/es/register`. The form asks for a document, then student data, contact or tutor, and a second step with the full Nagô ficha.
- The Nagô ficha (`register.extras_pack = martial_arts_uniform`) requires nationality, address, commune, school for a minor, health insurance, blood type, allergies, medical condition, health center, emergency contact, and protocol signature.
- Current cohort: `Capoeira Ñuñoa 2026` (`nunoa-2026`), 7 class-pack sections, enrollment fee 0.
- Public registration uses `first_open`. The family does not pick a section.
- Mercado Pago Chile is enabled in production, with credentials. Flow Chile is off.
- Bank transfer instructions are saved. Cash claim already exists on the pay page.
- Migration `283_cohort_bundle_pricing.sql` is applied. The plan table is empty.
- Bundle pricing already drives `/register` when the offered sections belong to an active plan.
- Admin create-user already asks for basic student and tutor fields. The long ficha lives on public registration, section links, and the admin create-lead dialog.

## Decision A — summer cohort and payment

Reuse the stored bundle price plan. Do not add a second pricing engine. Shared code still does not name an institute. Only a Nagô seed writes the plan, and only on the Nagô database. One plan per database stays the rule. Espacio Zenit keeps its own plan on its own database.

The flyer prices a week count, not a monthly class pack. Each week and day length is one section. The January charge is the camp total. The camp ends on 29 January, so later months have no charge.

### Cohort and sections

- Name: `Escuela de Verano 2027`. Slug: `verano-2027`.
- Dates: 2027-01-04 to 2027-01-29.
- Ages on the flyer: 5 to 13. Staff confirm age.
- No trial class. No enrollment fee separate from the camp total. Do not copy students from 2026.
- Twelve sections, Monday to Friday:

| Week | Dates | Media jornada AM | Media jornada PM | Jornada completa |
|---|---|---|---|---|
| 1 | 4–8 Jan | 09:00–13:00 | 14:00–18:00 | 09:00–18:00 |
| 2 | 11–15 Jan | 09:00–13:00 | 14:00–18:00 | 09:00–18:00 |
| 3 | 18–22 Jan | 09:00–13:00 | 14:00–18:00 | 09:00–18:00 |
| 4 | 25–29 Jan | 09:00–13:00 | 14:00–18:00 | 09:00–18:00 |

- Each section has its own week dates. Two weeks of the same day length do not overlap.
- AM and full day in the same week overlap. PM and full day in the same week overlap. The picker blocks that pair.
- Seat cap: 16 per section. Staff can edit `max_students` later.
- Teacher: one current admin profile, because this database has no `teacher` role.
- Section names include the week dates and the day length, because the picker lists every Monday-start section under Monday.

### Price groups

Currency CLP. Count unit: `section`. Role: `program`. `review_with_other_programs`: false, so two to four weeks of the same day length stay priced.

| Group | 1 week | 2 weeks (−5%) | 3 weeks (−10%) | 4 weeks (−15%) |
|---|---|---|---|---|
| Media jornada AM | 80000 | 152000 | 216000 | 272000 |
| Media jornada PM | 80000 | 152000 | 216000 | 272000 |
| Jornada completa | 150000 | 285000 | 405000 | 510000 |

- A family that wants morning and afternoon in the same week picks jornada completa.
- AM plus PM in the same registration is `program_mix`. Staff set the total.
- Drop-in is off. The flyer has no single-day price.
- Discount request stays on. Sibling 5% on the second child uses that path: the family writes the sibling name, staff agree the total.

### Public opening

After the seed:

- `registration_cohort_id` points at the summer cohort.
- The summer cohort becomes current.
- `inscriptions_enabled` stays true.
- `public_cta_mode` becomes `reserve` while summer is the public cohort.
- The 2026 cohort stays open for enrolled students. It is not archived.

### Payment modes

The pay page already shows online pay, transfer, and cash when a fee is due.

- Keep Mercado Pago Chile enabled. Do not rotate keys in this change.
- Keep the saved transfer text.
- Keep cash claim.
- Flow stays off. Nagô bills in CLP through Mercado Pago.

Card pay is already on in the database. Families do not see it today because public registration has a zero fee. After the summer plan is live, a priced registration opens the pay page with Mercado Pago.

## Decision B — short create, optional ficha later

Nagô registration, section enrollment links, and the admin create-lead dialog collect only:

Student:
- document
- first name
- last name
- birth date

Adult student also:
- email
- phone

Minor also:
- tutor name
- tutor document
- tutor email
- tutor phone
- tutor relationship

Privacy consent stays required on the public form. Summer week selection stays on the same short form.

The second Nagô step leaves `/register`. Nationality, address, commune, school, health, emergency contact, and protocol move to an optional ficha after the account exists.

- Student: `/dashboard/profile`.
- Tutor: `/dashboard/parent/child/edit` for that ward.
- Admin: the student ficha shows the stored pack and can edit it.
- Empty ficha does not block registration, payment, enrollment, or class.
- A filled ficha uses the same validation as today. A partial save is rejected with a field-level cause.
- Saving a complete ficha still copies address and care notes onto the profile when those fields are empty.
- Existing registrations keep the extras they already stored. Admin inbox and export still read them.
- On accept, if the lead has extras, copy them to the student ficha. New short leads start with an empty ficha.

Store the structured ficha on the student profile in a new nullable JSONB column. The registration row keeps `tenant_extras` for the lead history. Shared screens show the ficha only when `register.extras_pack` is `martial_arts_uniform`.

Other institutes keep their current fields and extras. Only the document step changes for them (Decision C). Mozarthitos family guide stays as it is.

## Decision C — live document lookup, no Continue button

Today `RegisterDniStep` shows only the document field. The Continue button calls `lookupRegistrationStudentAction`, then the form shows the other fields. The lookup stays. The button and the separate step go away.

`RegisterForm` is shared. This change applies to every institute, to section enrollment links, and to the admin create-lead dialog. No branch on an institute.

### Behavior

1. The form shows all basic fields from the first paint. The document is the first field.
2. The lookup starts 500 ms after the last keystroke. It also starts at once when the person leaves the field.
3. The lookup runs only when the normalized document has at least 6 characters. There is no country-specific check, because institutes accept DNI, RUT, and passport.
4. The same normalized document is not looked up twice in a row.
5. A new keystroke makes the previous request stale. The form ignores a stale response.
6. The person can keep typing in other fields while the lookup runs. A small status under the document says that the form is checking. The form does not lock.
7. Match: the form fills the fields that the person did not edit, and shows the existing notice. It never overwrites an edited field.
8. No match: the form shows no message. The person keeps filling the form.
9. If the document changes after a match, the form clears the values that came from that match. It keeps edited values.
10. Lookup failure: the form shows the cause and a code under the document. Registration stays possible, because the server resolves the identity again on submit.
11. Submit during a pending lookup waits for that lookup.

### Protection

The lookup is public and returns contact data for a known document. It has no rate limit today. Live lookup sends more requests, so the action gets a limit per IP, with the pattern of `loginIdentifierRateLimit`. The code is `lookup_rate_limited`.

`lookup_registration_student` is also granted to `anon` in the database. A direct call skips the action limit. See the resolved question.

### Code

- New hook `src/hooks/useRegisterDocumentLookup.ts`: debounce, stale guard, and status.
- New pure module under `src/lib/register/`: minimum length check and merge of a match into unedited fields.
- Contact and tutor fields become controlled, because `defaultValue` does not update after mount.
- `RegisterDniStep` and `continueRegistrationDni` are removed. `useRegisterDniDraft` keeps the document and drops the step. A stored draft with the old shape still loads.

## Surfaces (Web vs PWA)

### Public registration and pay page (Tier A)

- **Web (`web-desktop`):** `RegisterNagoSurface` plus the shared `RegisterForm`. After this change the form has one step: basic data, summer picker, privacy. The lookup status sits under the document field. Bundle picker desktop tree stays.
- **PWA (`web-mobile` / `pwa-mobile`):** same Nagô register shell. `RegisterForm` is one shared tree today. The bundle picker already mounts the PWA tree through `SurfaceMountGate`. Pay cards stay one column, with 44 px controls. Removing the extras step must not hide the picker or the pay button. The lookup status reserves its line, so the fields do not jump under the thumb while the person types.
- Shared actions, quote, and Mercado Pago checkout stay the same on both surfaces.

### Optional ficha (Tier A)

- **Web:** student profile uses `MyProfileScreen`. Tutor ward edit uses `ParentWardProfileForm` inside `ParentChildDetailLayout`.
- **PWA:** student profile uses `MyProfilePwaScreen`. Tutor ward edit uses the same form inside the parent narrow layout, with 44 px controls and full-width fields.
- Shared save action. The two trees do not keep separate copies of the ficha rules.

### Admin registrations and student ficha

Tier B — desktop-only (no PWA tree), except the registrations inbox PWA card, which already shows Nagô extras when present. An empty extras object shows no ficha block.

## Layers

- Seed: `supabase/seeds/nago/verano_2027.sql`. Guard on `site_themes.template_kind = 'nago'` and cohort `nunoa-2026`. One transaction. Idempotent. Audit rows.
- Migration: additive nullable JSONB on `public.profiles` for the structured ficha, plus RLS so a student writes only their row, a tutor writes only a linked ward, and admin reads and writes.
- Pure parse and schema stay in `src/variants/owned/nago/`.
- Register submit accepts empty extras when the pack is Nagô.
- Profile and parent actions save the optional ficha. They revalidate the profile routes. Client hooks call `router.refresh()`.
- Dictionaries: `en.json`, `es.json`, and `pt.json` for the optional ficha labels, empty state, and save errors. Spanish uses tuteo.
- Changelog row at commit time, because families and staff will see the summer cohort and the shorter form.

## Load order

1. Confirm this spec.
2. Write the ficha migration and the short-register change.
3. Write the summer seed. Do not open summer registration before the seed succeeds.
4. Apply the migration on every institute database. Apply the seed on the Nagô database only.
5. Confirm Mercado Pago remains enabled.
6. Open `/es/register` and check: basic fields only, twelve summer sections, one priced quote, three pay options.
7. Open a student profile and a tutor ward edit and save an optional ficha.

## Tests

- The form has no Continue button and shows all basic fields on first paint.
- Lookup: one request after the pause, none for a short document, stale response ignored, edited fields kept, match values cleared when the document changes.
- Lookup failure shows its code and does not block submit. The rate limit returns `lookup_rate_limited`.
- Update `registerForm.test.tsx`, `continueRegistrationDni.test.ts`, `useRegisterDniDraft.test.ts`, `AdminRegistrationCreateButton.test.tsx`, and the E2E helper `completeRegisterDniStep`.
- Nagô register no longer renders the extras step. Submit succeeds with empty extras.
- Other packs and institutes keep their current extras rules.
- Optional ficha save rejects a partial pack and accepts a complete pack.
- Student cannot write another student's ficha. Tutor cannot write an unlinked ward.
- Seed guard rejects another institute database. A second seed run changes nothing.
- Engine fixture: every summer tier, AM+PM review, same-week overlap.
- Existing bundle tests stay green.

## Risks

- Opening summer as current hides 2026 sections from public registration. Mitigation: 2026 stays in admin; enrolled students keep their packs.
- Shared picker copy says “monthly”. For this camp the January amount is the full stay. Mitigation: leave shared copy; the total is the amount due now.
- A family mixes AM and PM. Mitigation: review path and the full-day sections.
- Staff lose health data at enroll time. Mitigation: optional ficha after login, and admin can still fill it on the student ficha.
- Protocol is no longer signed at register. Mitigation: the optional ficha keeps the protocol block; staff can follow up from the empty-ficha state.
- Mercado Pago credentials could fail at checkout even when enabled. Mitigation: one live checkout check after the seed. Do not print keys.

## Done when

- The summer cohort, twelve sections, and price plan exist only on Nagô.
- A family can pick weeks and day length, see the flyer total, and pay with Mercado Pago, transfer, or cash.
- Nagô create asks only for basic student data, plus tutor data for a minor.
- The full ficha is optional and can be saved later by the student, the tutor, or staff.
- Typing a known document fills the form with no button, in every institute.
- Sibling discount can be requested and waits for staff.
- 2026 class-pack billing stays as it is.
- Manual QA (user): one real summer registration, one Mercado Pago payment, and one later ficha save on capoeiranago.cl.

## Out of scope

- Automatic sibling discount.
- A landing banner or a new summer page.
- Flow Chile.
- Bundle pricing for other Nagô cohorts.
- Changing 2026 class-pack prices.
- Changing the Mozarthitos family guide.
- Making the optional ficha mandatory before class.

## Resolved question

Anyone who types a known document gets that student's birth date, phone, and email, and the tutor's document, phone, and email. This is the behavior before this change too.

The user chose on 2026-12-30 to keep the full prefill, with a rate limit per IP in the action. The rejected option was to return only the student name.

Accepted risk: `lookup_registration_student` stays granted to `anon`, so a direct database call skips the action limit.
