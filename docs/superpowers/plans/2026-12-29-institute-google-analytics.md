# Institute Google Analytics 4

Spec: `docs/superpowers/specs/2026-12-29-institute-google-analytics-design.md`

## Files

- Create: `docs/adr/2026-12-29-institute-google-analytics.md`
- Create: `supabase/pulsar-migrations/066_platform_tenant_ga_measurement_id.sql`
- Create: `supabase/pulsar-migrations/067_institute_ga_measurement_id_changelog.sql`
- Create: `src/lib/analytics/gaMeasurementId.ts`
- Create: `src/lib/analytics/instituteGoogleAnalytics.ts`
- Create: `src/components/analytics/InstituteGoogleAnalytics.tsx`
- Create: tests under `src/__tests__/lib/analytics/` and `src/__tests__/components/analytics/`
- Modify: tenant mapper, schema, store, registry, parse, form, dictionaries, locale layout

## Steps

1. Write the ADR.
2. Add the Pulsar column and check constraint.
3. RED/GREEN: id reader and dashboard path skip.
4. RED/GREEN: tenant schema accepts a valid id, rejects a bad id, maps the column.
5. Add the form field and dictionary copy, including `invalid_ga_measurement_id`.
6. Mount the tag from the institute locale layout when the tenant id is set.
7. Add the changelog row.
8. Run the new Vitest files, then the touched mapper, schema, store, and form tests.

## Manual QA (user)

- Paste `G-Q4S7X79P7H` on the Nago tenant in CentroListo.
- Open `https://www.capoeiranago.cl/es` and confirm the Google tag.
- Confirm a hit in the GA property.
