# Institute Google Analytics 4

## Context

Institute sites created in CentroListo have no Google Analytics tag. Staff cannot paste the Google HTML snippet into Next.js. CentroListo already stores one GA4 id for its own host. Each institute needs its own id, set from the CentroListo control panel.

## Decision

Store a nullable `ga_measurement_id` on `platform_tenants`. Staff edit it on the tenant form. The institute locale layout loads GA4 when the id matches `G-` plus letters or digits. Send `page_view` on public paths. Skip `/dashboard`. Do not send names, emails, or phones.

## Options considered

- Store the id in institute `site_settings`. Rejected. The request asked for CentroListo staff to set the value per tenant. The control plane already holds per-tenant public settings.
- Reuse the CentroListo `platform_settings` id for every institute. Rejected. Each site needs its own property.
- Hardcode Nago's id. Rejected. The next tenant would need another code change.

## Consequences

- The measurement id is public. A save applies on the next request after the tenant registry refresh. No deploy is required.
- An empty id leaves the tag off.
- CentroListo host analytics stay on `platform_settings.ga_measurement_id`.
- Vitest covers id validation, tenant save reject, tag load, and the dashboard skip.
