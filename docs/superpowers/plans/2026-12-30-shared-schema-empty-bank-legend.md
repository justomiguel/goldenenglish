# Plan: shared-schema reads and empty bank legend

Spec: `docs/superpowers/specs/2026-12-30-shared-schema-empty-bank-legend-design.md`.

Write each test before the code that it covers.

## 1. Bound institute client

- Add `createBoundInstituteAdminClient` next to the other Supabase factories.
- Bind fleet telemetry, fleet review, payment providers, backup storage, and the connection probe.
- Log a failed bank-instructions read.

## 2. Pay methods

- Always list transfer on public enrollment pay methods.
- Keep the transfer radio when bank text is empty.

## 3. Legend copy and UI

- Add `common.bankTransferAskInstitute` in `en.json`, `es.json`, and `pt.json`.
- Show saved bank text or the legend on enrollment pay, monthly receipt upload, and event register.

## 4. Tests

- Cover the shared-schema bind, empty legend, saved text, and the bank-read log.
- Update the old hide-transfer tests.

## 5. Check

- Run the focused Vitest files.
- Check the changed pay and receipt surfaces.
- Skip E2E. Commit this change. Push to the remote.
