# Runtime Postgres IPv4 session pooler

Spec: `docs/superpowers/specs/2026-12-29-runtime-pg-ipv4-pooler-design.md`

## Files

- Create: `docs/adr/2026-12-29-runtime-pg-ipv4-pooler.md`
- Create: `src/lib/tenant/connectInstitutePg.ts`
- Create: `src/__tests__/lib/tenant/connectInstitutePg.test.ts`
- Create: `src/__tests__/lib/pulsar/prepareInstituteDataPlane.test.ts`
- Modify: every `src/lib/pulsar/` module that opens `pg.Client`
- Modify: `src/lib/pulsar/provisionSharedInstituteSchema.ts` error code
- Modify: `src/dictionaries/en.json`, `es.json`, `pt.json`
- Modify: `src/__tests__/lib/pulsar/pulsarTenantFormError.test.ts`
- Modify: `.cursor/rules/45-institute-migration-apply.mdc`

## Steps

1. Write the ADR.
2. RED/GREEN: connect helper rewrites a direct host with no IPv4, leaves a pooler URL, and retries the pooler after `ENETUNREACH`.
3. RED/GREEN: `prepareInstituteDataPlane` returns `pulsar_db_unreachable` when Pulsar Postgres cannot open.
4. Switch every runtime `src/lib/pulsar/` connect to the helper.
5. Add the form sentences in `en`, `es`, and `pt`.
6. Update rule 45.
7. Run the new tests and the touched tenant-save, close, and form-error tests.

## Manual QA (user)

- Save the Nago tenant on CentroListo and confirm the form succeeds.
- Confirm the GA id stays `G-Q4S7X79P7H` after that save.
