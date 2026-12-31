# Shared-schema reads and empty bank legend

## Intent

Matiss stores product tables in `tenant_matiss`. A read of `public.site_settings` fails because that table does not exist on the shared database. Every future `shared_schema` institute has the same shape. CentroListo fleet probes that open an unbound client hit `public` and mark the site as broken.

Several institutes also have an empty `bank_transfer_instructions` value. The pay screens hide the bank block in that case. A family then sees no destination and no next step. This change shows a legend that asks the family to request the bank details from the institute.

This spec replaces the empty-bank rule in `docs/superpowers/specs/2026-12-30-register-pay-choices-layout-design.md`. Transfer stays visible when the saved text is empty. The open transfer panel shows the legend. Receipt upload stays available.

## Facts checked

- Matiss `data_mode` is `shared_schema`. `postgres_schema` is `tenant_matiss`.
- The Matiss database has `tenant_matiss.site_settings` and `tenant_matiss.site_themes`. It has no `public.site_settings` and no `public.site_themes`.
- Matiss `bank_transfer_instructions` exists and the text length is 0.
- Live Matiss home and `/register` return HTTP 200. Request-path clients already call `bindInstituteDataPlane`.
- These CentroListo loaders create an institute client and skip the bind:
  - `src/lib/pulsar/loadPulsarFleetTelemetry.ts`
  - `src/lib/pulsar/loadPulsarFleetReview.ts`
  - `src/lib/pulsar/loadEnabledPaymentProviders.ts` (returns `[]` for every shared-schema tenant)
  - `src/lib/pulsar/backup/runInstituteBackupExport.ts` (storage list and download)
- `loadBankTransferInstructionsSetting` ignores a Supabase error and returns `null`. A schema miss then looks like empty bank text.
- Empty bank text today:
  - Enrollment pay hides the transfer radio and the upload form.
  - Monthly receipt upload hides `BankTransferInstructionsPanel`.
  - Event register hides the instructions block when the text is empty.

Empty bank text on the last production scan: Espacio Zenit, Golden, Mozarthitos, Matiss. Liora, Mi Mundo, and Nagô had saved text.

## Decision

1. Bind every CentroListo client that reads or writes institute product tables or storage to the tenant `dataMode` and `postgresSchema`.
2. Read payment providers for a shared-schema tenant from that tenant schema.
3. Keep transfer on the public enrollment pay page when bank text is empty.
4. Show one legend, from dictionaries, wherever a family looks for bank details and the saved text is empty.
5. Log a failed `site_settings` read with `[ge:server]`. Do not treat a read error as empty text without a log.
6. Do not invent bank details. Do not write bank details into the database.

## Shared-schema reads

Add a helper next to the other Supabase factories, for example `createBoundInstituteAdminClient(tenant)`. It calls `createAdminClientFromCredentials` and then `bindInstituteDataPlane`. CentroListo loaders use that helper. They do not call `.from("site_themes")` on an unbound client.

`probeSingleTenantConnection` receives the tenant record, or the same `dataMode` and `postgresSchema`, so the ping reads the institute schema.

`loadEnabledPaymentProviders` reads `payment_gateway_credentials` on the bound client for `shared_schema` as well as `project`.

Backup storage list and download use a bound client so object keys keep the `tenant_<slug>/` prefix.

A future free site with `data_mode = shared_schema` uses the same helper. No slug branch.

Project-mode tenants keep `public`. The helper is a no-op bind for those tenants.

`loadBankTransferInstructionsSetting` logs a Supabase error with scope `loadBankTransferInstructionsSetting` and the error code. The return value stays `{ instructions: null }` after that log, so the UI can still show the legend. The log is what support uses.

## Empty bank legend

When `(instructions ?? "").trim()` is empty, the family sees this legend. Spanish uses tuteo.

- `en`: `The institute has not published bank details yet. Ask the institute for the transfer data.`
- `es`: `El instituto aún no publicó los datos bancarios. Solicita los datos de transferencia al instituto.`
- `pt`: `O instituto ainda não publicou os dados bancários. Pede os dados de transferência ao instituto.`

Put the keys in `en.json`, `es.json`, and `pt.json`. Reuse one key on every family surface in this change. Suggested key: `bankTransferAskInstitute`.

Surfaces:

1. Enrollment pay page `/[locale]/matricula/[slug]/[token]`.
   - `resolveRegistrationPublicPayMethods` always appends `transfer`. Transfer is a standing institute path. Empty text does not remove it.
   - `enrollmentPayChoicePaths` lists transfer even when instructions are empty.
   - The transfer radio stays in the accordion.
   - The open transfer panel shows the title, then the saved text when it exists, or the legend when it is empty, then the file controls.
2. Student and parent monthly receipt upload, Web and PWA. Both trees pass `bankTransferInstructions` into `StudentMonthlyPaymentReceiptUploadForm`. That form shows the panel or the legend. `BankTransferInstructionsPanel` may accept an empty-legend prop, or the form renders the legend beside the panel.
3. Public event register, desktop and PWA. `EventRegisterDualTransferSection` shows the legend when the effective instructions are empty and transfer is a payment method.

Staff still save bank details in Finance settings. The admin finance form does not show the family legend as if it were saved text.

Do not show the legend on Trial convert. That screen has no bank-details block.

## Surfaces (Web vs PWA)

Enrollment pay is Tier A. The page has one column and no separate PWA tree.

- **Web (`web-desktop`):** transfer radio stays. The open panel shows saved text or the legend, then the file controls. Text wraps.
- **PWA (`web-mobile` / `pwa-mobile`):** same accordion. Radio rows and buttons stay at least 44 px tall. The legend wraps. No second tree.

Monthly payments are Tier A. `StudentPaymentsEntry` and `ParentPaymentsEntry` already split Web and PWA. Both pass the same `bankTransferInstructions` into the shared receipt form. Change the shared form. Do not fork a second legend.

Event register is Tier A. `EventRegisterSurfaceEntry` mounts desktop and PWA trees. Both use `EventRegisterDualTransferSection`. Change that shared section. Keep 44 px targets on the PWA tree.

CentroListo fleet screens are Tier B. Desktop only. No PWA tree.

## Layers

- Spec and ADR: this file, plus `docs/adr/2026-12-30-shared-schema-fleet-bind.md` after approval.
- Bound client helper: `src/lib/supabase/`.
- Fleet loaders: `src/lib/pulsar/`.
- Bank loader log: `src/lib/billing/loadBankTransferInstructionsSetting.ts`.
- Pay methods: `src/lib/register/resolveRegistrationPublicPayMethods.ts`, `src/lib/register/enrollmentPayChoicePaths.ts`.
- UI: enrollment transfer panel, monthly receipt form, event transfer section, `BankTransferInstructionsPanel` if the legend lives there.
- Copy: `en.json`, `es.json`, `pt.json`.
- Tests under `src/__tests__/`.

No migration. No RLS change. No new analytics event. The family legend is copy on an existing screen.

## Tests

- A shared-schema tenant ping calls `schema("tenant_…").from("site_themes")`, not `public.site_themes`.
- `loadEnabledPaymentProviders` reads providers for a shared-schema tenant.
- Backup storage uses the bound client.
- `loadBankTransferInstructionsSetting` logs a read error.
- Empty instructions still list transfer on the enrollment pay methods and choice paths.
- Opening transfer with empty instructions shows the legend and keeps the file controls.
- Opening transfer with saved text still shows that text, with line breaks.
- Monthly receipt upload shows the legend when instructions are empty.
- Event register shows the legend when transfer is on and instructions are empty.
- Spanish legend uses tuteo. `neutralSpanishCopy` stays green.

## Risks

- An unbound probe can still mark a new shared-schema site as down. Bind every fleet client in this change.
- A read error that looks like empty text can show the legend while the real fault is schema or RLS. The server log carries the code.
- Showing transfer with no bank text lets a family upload a receipt before they have an account. The legend tells them to ask the institute first. Upload stays so a family who already paid can still send the file.
- Mixed WIP is already in the tree from other tasks. Do not stash. Commit only this change, or ask if the tree is still mixed.
- The user asked to skip E2E for the commit of this work. Use `SKIP_E2E=1` only for that commit.

## Done when

- Matiss and every future shared-schema site are read from `tenant_<slug>`.
- CentroListo fleet telemetry does not fail Matiss with a missing `public.site_themes` table.
- An institute with empty bank text shows the legend that asks the family to request the data from the institute.
- Saved bank text still appears in full when it exists.
- Tests cover the bind, the empty legend, and the saved-text path.
- The agent checks the changed pay and receipt surfaces. Tenant smoke stays Manual QA (user).
- After the work is done, commit with E2E skipped, then push to the remote, because the user asked for that.

## Out of scope

- Writing bank details for Matiss, Espacio Zenit, Golden, or Mozarthitos.
- Changing payment amounts, gateways, or who may pay.
- A new PWA tree for the enrollment pay page.
- Trial convert payment buttons.
- Running Playwright E2E for this commit.
- Bundling the unrelated Nago register and ficha WIP into this commit.
