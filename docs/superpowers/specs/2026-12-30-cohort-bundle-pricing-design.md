# Bundle pricing for Verano 2027 at Espacio Zenit

Status: approved. Date: 2026-12-30.
ADR: `docs/adr/2026-12-30-cohort-bundle-pricing.md` (written after approval).

## Intent

A family selects one or more sections in the registration form. The form shows the monthly total for that combination. The family pays that total. Later months use the same rules.

## Availability

This payment mode is valid only for the cohort "Verano 2027" of Espacio Zenit.

- Only the Verano 2027 seed creates the plan. That seed runs only on the Espacio Zenit database.
- The plan is tied to the id of that cohort. A rename of the cohort does not move the plan.
- A unique index allows at most one plan in a database.
- No screen and no server action can create a plan or move it to another cohort.
- Admins cannot insert or delete the plan row. They can edit its prices, groups, and active flag.
- Copying a cohort does not copy the plan.
- The pricing tab, the picker, and the review and drop-in controls appear only for that cohort.
- Other institutes and other cohorts, including "2026" at Espacio Zenit, keep their current behavior.

Shared code does not name an institute. The stored plan is the only switch. Prices are data in that plan.

## Current behavior

- `RegisterSectionPicker` already accepts several sections. The default view hides the extra sections behind a second select.
- `buildRegistrationEnrollmentFeeInsertFields` reads only `academic_cohorts.default_monthly_fee`. It ignores `section_fee_plans`.
- Each section has a fixed monthly fee. The system adds the fees.
- After submit, the form shows a success dialog. The pay link arrives only by email.
- The admin funnel treats a registration payment as an enrollment fee. Its actions pass `joinDisposition: { kind: "behind" }`. Thus tuition paid at registration is not recorded as a paid month.
- `assignRegistrationCohortSectionAction` enrolls one section only.
- The inbox shows payment stages only when the cohort has an enrollment fee.
- `switchRegistrationPaySectionCore` and `assignRegistrationSectionAction` quote one section and keep the others.
- The public form has no notes field.

## Price model

Only one cohort has a bundle price plan. The plan has a currency and a list of price groups.

Each price group has:

- A name that families see.
- A role: `program` or `addon`.
- A count unit: `weekly_slot` (number of `schedule_slots`, minimum 1) or `section`.
- Tiers: a total monthly amount for each unit count (1, 2, 3, ...).
- For `addon` only: an optional amount per unit when the student also has a `program`.
- For `program` only: a flag `review_with_other_programs`.
- An optional description, for example "4 classes per weekly slot".

Each section belongs to at most one group. A section can include other sections of the same cohort.

### Evaluation

The pure engine lives in `src/lib/billing/bundlePricing/`. The browser preview and the server use the same engine.

1. Expand included sections. An included section costs 0 and does not count.
2. Count the units in each group.
3. If a group has no tier for its count, the result is `needs_review` (`tier_missing`). The exception is step 5.
4. If two or more program groups are present, the result is `needs_review` (`program_mix`). If a group with `review_with_other_programs` has more than one unit, the result is the same.
5. If exactly one program group is present and an addon group has an addon amount, each addon unit costs that amount.
6. Otherwise each group costs its tier amount.
7. A section without a group adds its own monthly fee. If that fee is 0, the result is `needs_review` (`price_missing`).
8. If the family asks for a special discount, the result is `needs_review` (`discount_requested`).

The engine splits each group total across its sections. It rounds to the minor unit of the currency. It gives the remainder to the first sections in a stable order. The lines always add up to the total.

## Data

One additive migration under `supabase/migrations/`. All objects use `public.`.

| Table | Purpose |
|---|---|
| `cohort_bundle_price_plans` | The single plan: cohort id, currency, active flag, drop-in amount, discount-request flag. |
| `cohort_bundle_price_groups` | Groups of a plan. Tiers are validated JSONB. |
| `cohort_bundle_price_sections` | Section to group. One row per section. |
| `cohort_bundle_included_sections` | A section includes another section. |
| `registration_bundle_quotes` | Authoritative quote, review state, reasons, family notes, agreed total. |
| `student_bundle_agreements` | Total agreed by staff for one student, one cohort, and one exact set of sections. |
| `student_bundle_month_charges` | Amount per student, section, and month, with state `priced`, `included`, or `needs_review`. |
| `student_bundle_sync_state` | Marks a student and cohort as stale. |
| `drop_in_bookings` | One paid single class on one date. |

RLS:

- Admins read all tables.
- Admins write groups, section assignments, and inclusions of the existing plan. They cannot create, move, or delete the plan.
- Students and their tutors read their own month charges.
- Only the service role writes quotes, charges, and sync state.
- The public form gets plan data from the server. Anonymous users get no table access.

`registrations` accepts anonymous inserts. For that reason the authoritative quote is in `registration_bundle_quotes`. `registrations.fee_snapshot` keeps a copy for existing readers. Checkout and capture read the authoritative quote.

## Registration form

Applies to `/register`, section enrollment links (`/i`), and the admin create dialog.

- A React context provider wraps `RegisterSurfaceByTemplate`. Owned tenant surfaces do not change.
- A new picker replaces `RegisterSectionPicker` only when the form offers sections of the cohort with the active plan.
- One registration cannot mix sections of that cohort with sections of another cohort.
- The picker lists sections by weekday with checkboxes. The family can check several.
- A summary updates on each change. It shows the selected sections, the rule applied, the monthly total, and the amount due now.
- If a program includes a section, the picker marks that section as included and disables it.
- The picker blocks sections with overlapping schedules.
- An optional notes field accepts up to 500 characters.
- A checkbox "I want to request a special discount" requires notes and sends the request to review.
- In `needs_review`, the summary hides the total and says that staff will confirm it. It shows the institute contact from the brand layer.

### Submit

1. The server validates the sections and computes the quote again. It ignores any client amount.
2. If the plan cannot be read, the server rejects the submit with `bundle_quote_unavailable`. It does not fall back to a free registration.
3. The quote charges one month for all sections: the first billable month from `pickJoinPackageMonth`.
4. If the quote is priced, the server sets `awaiting_fee` and `enrollment_fee_mail_sent_at`. The browser opens the pay page. The email also has the link.
5. If the quote needs review, the server stores the quote and sends an email that says staff will confirm the total.

### Existing students

The server adds the active enrollments of that student in the same cohort. The amount due is the new total minus what the month already has paid. The public preview does not reveal current enrollments. It tells an existing student that the final total includes them. The pay page shows only the new sections and the amount due.

## Payment and enrollment

- The pay page lists all sections and the total. It uses the existing gateways, transfer, and cash options.
- Before checkout, the server checks the quote against current enrollments. If the total changed, it updates the quote and asks the family to confirm.
- When payment is confirmed (gateway, approved receipt, or staff), one idempotent function:
  1. Creates or reuses the student with `acceptRegistrationLead`.
  2. Enrolls the student in all quoted sections and included sections.
  3. Stores the month charges.
  4. Records each snapshot line as an approved payment with the exact amount and method.
  5. Sets the registration to `enrolled`.
- If a section is full or fails, the registration stays in `paid_without_section`. Staff finish it with one action for all sections.
- `switchRegistrationPaySectionCore`, `assignRegistrationSectionAction`, `proposeRegistrationScheduleAction`, and `startAdminRegistrationEnrollmentFeeFlow` quote the full set. They keep an agreed total. They do not rewrite a captured quote.
- Revert actions also remove the payments and enrollments that this flow created.
- Verano 2027 has no trial class. `/unirse` rejects a conversion into the cohort with the plan.

## Staff review

- A cohort with an active plan shows the payment stages in the inbox.
- A quote in `needs_review` counts as a charging registration. `markRegistrationContacted` does not accept it for free.
- The funnel panel shows the sections, the reasons, and the notes.
- Staff enter the agreed monthly total. The server splits it, saves an agreement, and emails the pay link.
- Staff can also edit the total of a priced quote before payment.

## Monthly billing

- A trigger on `section_enrollments` marks the student and cohort stale when an enrollment changes. This covers every enrollment path.
- One server function recomputes stale charges with the pure engine. Enrollment actions call it at once. Billing loaders call it before they read.
- `resolveSectionPlanMonthlyAmount` and `buildStudentMonthlyPaymentsRow` use the stored charge in place of the plan fee. Charges are full-month amounts. Scholarships apply after.
- All loaders that call these functions pass the charges. Direct readers of `section_fee_plans` for student amounts use them too.
- A change of enrollments reprices the current month and later months. Earlier months keep their amounts.
- If a month has an approved or pending payment, those lines stay fixed. New sections in that month cost the difference, never less than 0. A drop gives no automatic refund.
- An `included` line shows as included. A `needs_review` line cannot be paid. Staff set the agreed total in the student billing tab.
- An agreement applies while the set of sections is the same.
- A change to the plan reprices unpaid months from the current month.
- Annual settlement is not offered for sections in a bundle plan.

## Drop-in class

- The plan can set a drop-in amount and the sections that offer it.
- The form has a second mode: "Single class". The person picks one section and one date inside the section period.
- The booking uses a `registrations` row with the new intent `drop_in` and a `drop_in_bookings` row. It creates no enrollment.
- Payment uses the same pay page. The same person can book many times.
- Capacity for a date counts active enrollments and paid bookings for that date.
- Staff see bookings in the pricing tab and on the section attendance view. They can mark a booking paid, attended, absent, or cancelled.
- Drop-in bookings stay out of the enrollment funnel and out of trial credit.

## Admin setup

A new tab `pricing` in `AcademicCohortDetailShell`. The tab exists only on the cohort that owns the plan.

- Edit, activate, and deactivate the plan.
- Create, edit, and delete groups and tiers.
- Assign sections to groups in bulk. Set included sections.
- Preview the total for a sample selection.
- `AcademicSectionFeesPanel` shows the group of the section and links to the tab, only in that cohort.
- The editor stays because staff must assign the five program sections later.

## Surfaces (Web vs PWA)

### Registration form and pay page (Tier A)

`RegisterForm` is one shared tree today. The new picker and summary get two trees behind `SurfaceMountGate`. One hook holds the state.

- Web (`web-desktop`): two columns. The section list is on the left. The summary stays visible on the right.
- PWA (`web-mobile`, `pwa-mobile`): full-width rows of at least 44 px, grouped by day. A sticky bottom bar shows the count and the total and respects safe areas. A tap opens a sheet with the details. The pay button is full width.

### Admin registrations (has a PWA tree)

- Web: the quote block is inside `AdminRegistrationFunnelPanel`.
- PWA: `AdminRegistrationPwaCard` shows the total or the review state. `AdminRegistrationActionsSheet` reuses the same block with 44 px controls.

### Parent and student payments (Tier A)

Both trees read the same view model. Each adds the "included" and "price pending confirmation" states.

- Web: existing payment tables.
- PWA: `ParentPaymentsScreenPwa`, `MonthlyPaymentsSectionAccordion`, `StudentMonthlyPaymentsPwaAccordionList`.

### Cohort pricing tab and student billing tab

Tier B — desktop-only (no PWA tree).

## Errors, copy, audit

- Each failure has a code and a sentence in `en`, `es`, and `pt`. Examples: `bundle_quote_unavailable`, `bundle_quote_changed`, `bundle_notes_required`, `bundle_notes_too_long`, `bundle_schedule_overlap`, `bundle_review_pending`, `bundle_tier_invalid`, `bundle_inclusion_cycle`, `bundle_cohort_mix`, `bundle_not_available`, `drop_in_date_invalid`, `drop_in_full`.
- Server logs use the same codes. Logs do not contain notes.
- `recordSystemAudit` records plan changes, agreed totals, and drop-in status changes. Payments use `auditFinanceAction`.
- `recordUserEventServer` records an `action` event when a bundle registration is paid.
- Admin tours for the cohort page and registrations stay in sync. Tours do not point at controls that only this cohort has.

## Espacio Zenit: Verano 2027

- Cohort "Verano 2027", 2027-01-04 to 2027-02-26. Same prices in both months.
- 24 sections, one per listed line, 30 seats each. Repeated courses get the weekday in the name.
- Teachers from 2026 where they match. Emilia Lopez for the others.
- No enrollment fee. No trial class. No copied students.
- The cohort becomes current and opens web registration.

| Group | Role | Unit | Prices (CLP) |
|---|---|---|---|
| Talleres | addon | weekly slot | 1: 30000, 2: 48000, 3: 67000, 4: 80000. With a program: 15000 each. |
| Formativos 16 horas | program | section | 1: 65000, 2: 97500 |
| Compañía Mini Kids | program, review with others | section | 48000 |
| Zenit Technique | program, review with others | section | 55000 |

- All 24 sections go to "Talleres", including Danza Contemporánea and Flexibilidad.
- Drop-in class: 9000, for all 24 sections.
- The five program sections have no schedule yet. The groups exist now. Staff create those sections later, assign them, and set Zenit Technique to include Danza Contemporánea.

Load order: apply the migration, deploy the code, then run one idempotent seed transaction with audit rows. The seed lives in `supabase/seeds/espaciozenit/`. It creates the cohort, the sections, and the plan. The cohort is not opened before the code is live.

## Assumptions

- More than 4 workshops or 3 formative programs go to staff review.
- Danza Contemporánea and Flexibilidad count as regular workshops in the tiers.
- The 15000 addon price applies to every program, including Mini Kids and Zenit Technique.
- A confirmed payment enrolls the student at once.

## Tests

- Engine: every tier, addons, inclusions, review reasons, rounding.
- Submit ignores client amounts and fails closed.
- Capture is idempotent and records exact amounts for all sections.
- Requote paths keep all sections and agreed totals.
- Month charges: add, drop, frozen months, review.
- Cohorts without a plan keep current results and show no pricing tab.
- A second plan is rejected. Copying a cohort does not copy the plan.
- Error messages: one validation code, one business code, one unknown code.
- UI: both picker trees, funnel panel, pricing tab.
- Existing: `tierADashboardEntries`, `tierADashboardEntrySurface`, `AdminRegistrationPwaCard`, `AdminRegistrationsPwaList`, `registerForm`, `RegistrationMatriculaPayScreen`.
- One Playwright flow on the isolated stack.

## Risks

- A missed billing reader shows a wrong amount. Mitigation: one loader and a test per reader.
- A stale charge. Mitigation: the database trigger and the sync before reads.
- A double gateway callback. Mitigation: idempotent capture.
- The migration reaches all institutes because the apply command runs on each one. Mitigation: the tables are additive and stay empty. Only the Espacio Zenit seed fills them.

## Done when

- A family selects several sections, sees the total, pays it, and is enrolled in all of them with that month paid.
- Later months charge the same combination price in portals, collections, and gateways.
- Review cases wait for an agreed total from staff.
- Drop-in classes can be booked and paid.
- Other cohorts and other institutes behave as before and cannot enable this mode.
- Tests, typecheck, and lint pass. The ADR exists.
- No changelog entry. Every institute reads the same changelog.
- Manual QA (user): check the live Verano 2027 form and one real payment on Espacio Zenit.

## Out of scope

- Bundle pricing for any other cohort or institute.

- Automatic sibling discounts.
- Proration by attended classes.
- Automatic refunds.
- Attendance limits for the "4 classes" description.
