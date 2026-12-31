# Plan: enrollment pay choices radio accordion

Spec: `docs/superpowers/specs/2026-12-30-register-pay-choices-layout-design.md`.

Write each test before the code that it covers.

## 1. Paths

- Add a pure helper that lists online, transfer, and cash from gateways, bank text, and the cash label.
- Hide transfer when bank text is empty.

## 2. Copy

- Add the new `register` keys in `en.json`, `es.json`, and `pt.json`.
- Pass those labels from the matricula pay page.

## 3. Accordion UI

- Replace the stacked pay buttons with a radio accordion.
- Open the selected panel under that row.
- Show saved bank text whenever transfer opens.
- Keep file, send, cash, and gateway actions.

## 4. Tests

- Cover empty start, each radio, bank text, empty instructions, file rule, and cash success.
- Update `RegistrationMatriculaPayScreen.test.tsx` for the new radios.

## 5. Check

- Run the focused Vitest files.
- Check the pay choices in the browser when a pay link is available.
