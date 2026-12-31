# Register pay choices: radio accordion

## Intent

After registration, the public pay page shows cash, online pay, and receipt upload as one stack of similar filled buttons. A family cannot tell that these are different payment options. This change keeps the same actions. The family picks one radio. That option opens its layout immediately under the chosen row, like an accordion. When the family picks transfer, the saved bank details always appear above the file control.

## Current screen

The pay page is `/[locale]/matricula/[slug]/[token]`. `RegistrationEnrollmentPayChoices` renders:

1. A full-width primary button for cash.
2. The heading `enrollmentPayOnline`, then one primary button per gateway.
3. A thin bordered form titled `enrollmentPayUploadChoice`, with bank text, a secondary file button, and another primary send button.

Cash, Flow, Mercado Pago, and send-receipt share the same primary fill. All three paths stay visible at once.

The upload form is always on the enrollment pay choices, even when `methods` does not include `transfer`. Bank text renders only when `transferInstructions` is a non-empty string. `resolveRegistrationPublicPayMethods` adds `transfer` only when those instructions exist. The enrollment choices UI does not use that `transfer` flag to hide the upload form.

Bank details live in `site_settings.bank_transfer_instructions`. Staff edit them in Finance settings.

`/register` itself has no transfer upload. This spec covers the pay page that follows registration.

## Decision

Show a radio group. Each radio is a full-width option row with an icon, a title, and a one-line hint.

Order:

1. **Pay online** — only when at least one gateway exists
2. **Bank transfer** — only when saved bank instructions have text
3. **Cash**

No option starts selected. The family must pick one. The open panel sits **immediately under the selected row**. The other rows stay visible and stay enabled, so the family can switch. Do not disable the other radios. A radio group already allows only one choice. Hidden actions from the closed options stay out of the tab order.

| Selected radio | Open panel, under that row |
|---|---|
| Pay online | Gateway buttons for Flow and Mercado Pago, when those methods exist |
| Bank transfer | Title, then the saved bank text, then choose file, then send receipt |
| Cash | Short hint, then the cash report button |

Transfer rules:

- Read the same institute setting the pay page already loads: `bank_transfer_instructions`.
- The transfer radio stays visible when the saved text is empty.
- Opening transfer shows the full saved text, with line breaks kept, or the ask-institute legend when the text is empty.
- Do not invent bank details in the UI.

If the institute offers only one of these paths, skip the radios and show that path open. If that one path is transfer, the bank text still appears.

Colors come from existing tokens. Do not add hex values.

| Option | Unselected row | Selected row | Open panel |
|---|---|---|---|
| Online | `--color-surface` + `--color-border` | `--color-primary` border, wash of `--color-primary` at 10% | Gateway buttons stay primary |
| Transfer | `--color-surface` + `--color-border` | `--color-secondary` border | Send receipt stays primary. Choose file stays secondary |
| Cash | `--color-surface` + `--color-border` | `--color-border` on `--color-muted` | Cash report uses ghost or outline, not the pay-now fill |

The selected row keeps a visible radio mark. Color is not the only selected signal.

Keep current behavior:

- Cash still claims the payment and waits for staff.
- Online still starts Flow or Mercado Pago.
- Transfer still needs a file before send.
- Receipt success and cash success still leave the page.
- A file chosen on transfer stays chosen if the family switches away and back, until they leave the page.

## Copy

Add keys in `en.json`, `es.json`, and `pt.json` under `register`:

- `enrollmentPayChooseLead` — pick one way to pay.
- `enrollmentPayOnlineHint` — pay now with the institute gateway.
- `enrollmentPayTransferHint` already exists. Keep it, and show the transfer title `enrollmentPayTransfer`.
- `enrollmentPayTransferWhere` — where to transfer. Spanish can reuse the monthly sense of `Dónde transferir`.
- `enrollmentPayCashHint` — use this only after you already paid in cash.
- `enrollmentPayCashTitle` — cash, if the current cash button label is too long for the radio row.

Keep the current action button labels. Spanish stays tuteo.

## Surfaces (Web vs PWA)

Tier A public page. The current pay page has one column and no separate PWA tree. Phone and desktop keep that shared screen.

- **Web (`web-desktop`):** radio rows stacked in the existing `max-w-lg` column. The open panel sits under the selected row. Transfer bank text stays fully visible, not truncated.
- **PWA (`web-mobile` / `pwa-mobile`):** same accordion. Each radio row and every control stays at least 44 px tall. Bank text wraps. Do not add a second tree. Shared actions and labels stay the same.

## Layers

- UI: `RegistrationEnrollmentPayChoices`. Split a radio row or panel piece if the file would pass 249 lines.
- Copy: dictionaries `en`, `es`, `pt`.
- Page wiring: `src/app/[locale]/matricula/[slug]/[token]/page.tsx` already passes `transferInstructions`. Keep that path.
- Tests: `RegistrationMatriculaPayScreen.test.tsx` and a focused choices test if the screen test grows.

No migration. No change to payment actions, amounts, or who may pay. Staff still save bank details in Finance settings.

## Tests

- The pay state shows the choose-one lead and the radios for the paths that exist. No panel is open until a radio is chosen.
- Choosing online shows the gateway buttons under that row and hides transfer and cash actions.
- Choosing transfer shows the saved bank text under that row, then the file controls. Send stays disabled until a file is chosen.
- If bank instructions are empty, the transfer radio and the upload form are absent.
- Choosing cash shows the cash report button under that row.
- The other radios stay enabled after a pick.
- Cash success still hides the choices.
- If only one path exists, that path is open and the radio group is absent.

## Risks

- A dark tenant theme can hide a muted selected cash row. Use token pairs that already pass contrast on that host.
- A new filled color outside tokens would break the design system. Stay on tokens.
- Changing action button names would break the current tests. Keep accessible names unless the copy change is required.
- If no radio starts selected, a family must tap once more. That extra tap is the cost of making the choice explicit.
- If staff leave bank details empty, families will not see transfer. That is the correct empty state. Staff must save the details in Finance settings.

## Done when

- The pay page asks the family to pick one radio.
- Only the selected option opens its layout, immediately under that row.
- The other radios stay available so the family can switch.
- Choosing transfer always shows the saved bank details when they exist.
- Transfer stays hidden when those details are empty.
- A family can tell online pay, transfer receipt, and cash report apart.
- Payment behavior stays the same.
- Tests cover the empty start, each radio, the bank text, the empty-instructions path, and the file rule.
- Manual QA (user): save bank details in Finance settings, open a live Espacio Zenit pay link, pick transfer, and confirm the bank text on phone and desktop.

## Out of scope

- The `/register` form fields.
- Parent and student monthly payment tabs.
- Event registration payment picker.
- New payment methods.
- Disabling the unselected radios.
- Writing bank details into the database from this change.
- A changelog row is added only at commit time, if staff or families will notice the change.
