# Bundle pricing for one cohort

Date: 2026-12-30. Spec: `docs/superpowers/specs/2026-12-30-cohort-bundle-pricing-design.md`.

## Context

The cohort "Verano 2027" of Espacio Zenit prices a combination of sections. The monthly total depends on how many sections a student takes and on their groups. The existing model gives each section a fixed fee and adds the fees.

This mode is valid only for that cohort. Shared code must not name an institute. `registrations` accepts anonymous inserts, so a client can forge `fee_snapshot`.

## Decision

### One stored plan is the switch

- `supabase/migrations/283_cohort_bundle_pricing.sql` adds empty tables to every institute.
- Only `supabase/seeds/espaciozenit/verano_2027.sql` inserts a plan. The seed checks a cohort id that exists only in that database.
- A unique index allows one plan per schema. The trigger `bundle_plan_guard` rejects inserts and deletes from `anon`, `authenticated`, and `service_role`. It also rejects a change of `cohort_id`.
- No screen or server action creates a plan. Cohort copy does not copy it.
- An inactive plan turns the mode off. That cohort then uses the regular section fees.
- Shared code reads the plan. It does not check an institute or a cohort name.

### One engine, stored results

- The pure engine in `src/lib/billing/bundlePricing/` computes every price. The browser preview and the server use it.
- The server computes the quote again on submit. It ignores amounts from the client.
- `student_bundle_month_charges` stores the amount per student, section, and month.
- Triggers on enrollments, payments, agreements, and the plan mark a student stale in `student_bundle_sync_state`.
- `syncBundleCharges` recomputes stale students. `bundle_replace_charges` writes only when the version did not change.
- Billing loaders call `loadBundleCharges`. It returns charges as `SectionFeePlan` rows tagged with `bundleState`. Existing readers keep their shape.

### Authoritative quote

- `registration_bundle_quotes` holds the quote. Only the service role writes it.
- The trigger `bundle_registration_guard` rewrites `registrations.fee_snapshot` from that quote. It removes a forged `bundle` marker.
- A lead for the plan cohort without a quote gets the status `unquoted`. The trigger blocks payment and enrollment for that lead.
- Code routes a registration on the `fee_snapshot.bundle` marker.

### Detection and failure

- Detection on shared paths is tolerant. A missing table or a failed lookup means no plan.
- If the client used the bundle picker and the plan read fails, submit fails with `bundle_quote_unavailable`.
- Without the picker, the database trigger is the backstop.
- After a registration or a section is known to use the plan, reads fail closed.

### Billed month

`pickBundleMonth` selects the first month that has a class left. It has no limit on the distance to the start. The spec named `pickJoinPackageMonth`. That function returns null when the cohort starts two or more months ahead.

### Existing students

The public form identifies a student by document only. When current enrollments or payments change the amount, the quote is private. The browser gets no pay link. The link goes only to the mailbox on file. The pay page shows only the new sections.

### Capture

- `acceptRegistrationLead` checks the quote before it creates an account.
- `bundle_capture` enrolls every section and records every payment in one transaction. A second call changes nothing.
- The server marks the payment on the registration first. If enrollment fails, the lead stays paid without a section.
- `bundle_revert` removes only the payments and enrollments that the capture created.
- A drop-in booking uses `registrations.intent = 'drop_in'` and `drop_in_bookings`. It creates no account and no enrollment.

## Options considered

- A branch on the institute slug. Rejected. Shared code must not name an institute.
- An admin control that creates a plan for any cohort. Rejected. The mode is valid for one cohort only.
- The engine in PL/pgSQL. Rejected. The browser preview would need a second copy or a request per change.
- Prices computed on each billing read. Rejected. Past months must keep their amounts.
- The quote only in `registrations.fee_snapshot`. Rejected. Anonymous inserts can forge it.
- Separate inserts from the server for capture. Rejected. A partial failure would leave some sections enrolled.

## Consequences

- Every institute gets the tables and five triggers on shared tables. Without a plan, each trigger does one indexed lookup.
- Shared loaders do one extra lookup for the plan.
- A billing reader that skips `loadBundleCharges` shows a wrong amount. New readers of student amounts must use it.
- If a sync fails, stored charges stay until the next read. The failure is logged.
- The cohort that owns the plan cannot be deleted. Staff can archive it.
- Waiving the fee is blocked. Staff set an agreed total instead.
- Some databases have migrations 279 to 282 that are not in git. This migration uses number 283.
- Payments with `payment_kind` `section_extra` do not count as tuition.
- The migration stops when `registrations_admin_list_aggregates` has an unknown definition.

### Observability

- Failures log with `[ge:server]`, a `bundle.*` scope, and the same code that the person sees. Logs contain no notes.
- `recordSystemAudit` records plan edits, agreed totals, and drop-in status changes.
- `auditFinanceAction` records captures and reverts with `resourceType` `registration_bundle_quote`.
- A capture inserts an `action` event with entity `bundle_registration_paid` into `user_events`. The insert uses the service client because a gateway callback has no session.
- Signal: registrations with `fee_captured`, a bundle quote, and no `captured_at`. Target: none older than one day. If one exists, read the `bundle.gatewayCapture`, `bundle.settle`, and `bundle.capture` logs and finish it from the registrations inbox.

### Tests

Vitest covers the engine, the adapters, the wired readers, and both UI trees. One Playwright flow covers registration on the isolated stack.

### Rollout

1. Apply the migration.
2. Deploy the code.
3. Run the seed on the Espacio Zenit database.
