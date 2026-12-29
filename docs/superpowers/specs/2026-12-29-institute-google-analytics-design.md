# Institute Google Analytics 4

## Understanding

- Google Analytics on an institute site cannot use the HTML snippet from Google. The site is Next.js. Staff paste a GA4 measurement id.
- CentroListo already stores one id for `centrolisto.cl` on `platform_settings`. Institute sites have no equivalent.
- Any site created in CentroListo must be able to load GA4. Staff set that id for that tenant in the CentroListo control panel.
- The live Nago site does not load `gtag` today. After this change, staff can paste `G-Q4S7X79P7H` on the Nago tenant form.

## Assumptions

- The person who sets the id is CentroListo staff. The institute admin screen does not get this field.
- An empty field turns the tag off for that tenant.
- A valid id matches `G-` plus letters or digits, the same check CentroListo already uses.
- The tag loads on public institute pages, including home, register, login, blog, and events.
- Paths under `/dashboard` send no GA hits. Those screens are signed-in product use.
- New tenants start with an empty id. This change does not write Nago's id into SQL.
- CentroListo keeps its own analytics tab for the CentroListo host.
- Cookie banner stays out of scope, same as the CentroListo GA work.
- No name, email, or phone goes to Google.
- Local `TENANTS_CONFIG_JSON` may carry `gaMeasurementId` as a fallback when Pulsar is unset.

## Decisions

- Add nullable `platform_tenants.ga_measurement_id` with the same `G-[A-Z0-9]+` check as `platform_settings`.
- Staff edit the id on the tenant form at `/admin/tenants/new` and `/admin/tenants/[slug]`. Place the field in the identity section so it is visible without opening later fields.
- Save goes through `savePulsarTenantAction`. An invalid id returns `invalid_ga_measurement_id`. The form shows a sentence that names the cause and the code.
- The institute locale layout reads the current tenant with `resolveRequestTenant()`. When the id is valid, it mounts the GA tag.
- Reuse the CentroListo gtag install pattern: `send_page_view: false`, then one `page_view` on each App Router path change.
- Institute hits do not reuse CentroListo event names (`cl_click`, `cl_contact_submit`). This change sends `page_view` only.
- The measurement id is public. It is not a secret. It lives in the database. A save applies on the next request after the tenant registry cache refresh. No deploy is required.
- Add `gaMeasurementId` to `TenantConfig` and `parseTenantRow`. Do not put it on `TenantPublicEnv`. The server layout passes the id as a prop.
- If the Pulsar select fails because the new column is missing, fall back to the current select and treat the id as empty. Tenant loading must keep working before the migration runs.
- After approval, write `docs/adr/2026-12-29-institute-google-analytics.md`.

## Surfaces (Web vs PWA)

Public institute pages are Tier A. The locale layout already wraps Web and PWA. One GA mount in that layout covers `web-desktop`, `web-mobile`, and `pwa-mobile`. The two trees do not need separate tag code.

The CentroListo tenant form is Tier B. It is desktop-only and has no PWA tree. Shared tenant save, mapper, and registry changes must keep the public institute layout able to read the id on every surface.

CentroListo marketing GA stays on the Pulsar host branch of the same layout. This change does not alter that branch except for shared id validation if a helper is extracted.

## Proposed plan

1. Write the ADR.
2. Add Pulsar migration `066_platform_tenant_ga_measurement_id.sql`.
3. Extend mapper, schema, form values, tenant registry, and `TENANTS_CONFIG_JSON` parse.
4. Add the field and error copy in `en.json`, `es.json`, and `pt.json`.
5. Mount the institute GA component from the locale layout.
6. Add Vitest for id validation, tenant save reject, layout skip of `/dashboard`, and form field render.
7. Add the product changelog row. Area `admin`.

## Risks and mitigation

- A bad id in the script URL would inject markup. Reject anything that fails the `G-` check before render.
- A missing column would break tenant load. Keep the select fallback.
- Double page views would inflate reports. Keep `send_page_view: false` and send `page_view` from the app.
- Institute dashboards would mix staff traffic into marketing reports. Skip `/dashboard`.
- Hardcoding Nago would break the next tenant. Store the id on the tenant row.

## Definition of done

- Staff can save or clear a GA4 id on any CentroListo tenant form.
- A public page of that tenant loads `https://www.googletagmanager.com/gtag/js?id=<id>` when the id is set.
- An empty id loads no Google tag.
- `/dashboard` on that tenant sends no GA page view.
- CentroListo host GA still uses `platform_settings.ga_measurement_id`.
- Invalid ids do not save. The form shows the code `invalid_ga_measurement_id`.
- Tests cover a valid id, an invalid id, an empty id, and the dashboard skip.
- Manual QA (user): paste `G-Q4S7X79P7H` on Nago in CentroListo, open `https://www.capoeiranago.cl/es`, confirm the tag in the page source, confirm a hit in GA.

## Out of scope

- Institute admin UI for the id.
- Cookie consent.
- Custom click or conversion events for institutes.
- Seeding Nago's measurement id in SQL.
- Changing CentroListo host analytics events.
- Google Tag Manager containers (`GTM-…`).
