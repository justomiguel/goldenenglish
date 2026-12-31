# ADR: bind CentroListo institute clients to the shared schema

## Context

Matiss uses `data_mode = shared_schema` and `postgres_schema = tenant_matiss`. Product tables live in that schema. The shared database has no `public.site_settings` and no `public.site_themes`. Request-path clients already call `bindInstituteDataPlane`. Some CentroListo loaders still open an unbound service-role client and read `public`. Those reads fail for Matiss and for every future shared-schema institute.

## Decision

Every CentroListo client that reads or writes institute product tables or storage uses `createBoundInstituteAdminClient`. That helper binds the client to the tenant schema. Project-mode tenants stay on `public`.

## Options considered

- Keep unbound clients and skip shared-schema tenants. Rejected: fleet telemetry then marks Matiss as down, and payment-provider reads stay empty.
- Rewrite each query with an explicit schema name. Rejected: `bindInstituteDataPlane` already owns that rewrite.

## Consequences

- Fleet probes, logos, payment providers, and backup storage follow `tenant_<slug>`.
- A new shared-schema site uses the same helper. No slug branch.
- Tests must mock a client that can bind, or mock the bound helper.
- A failed bank-instructions read is logged. Empty text still shows the family legend.
