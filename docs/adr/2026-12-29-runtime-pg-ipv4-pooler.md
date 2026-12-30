# Runtime Postgres IPv4 session pooler

## Context

CentroListo tenant save opens `PULSAR_DATABASE_URL` with Node `pg`. Production logs show `ENETUNREACH` to an IPv6 address. The host is `db.<ref>.supabase.co`. The Vercel runtime has no IPv6 route. Institute `database_url` values use the same direct host. The migration apply command already opens those hosts through the session pooler. Runtime clients did not.

## Decision

Runtime Node `pg` connects through `connectInstitutePg`. The helper reuses `resolveInstituteDatabaseUrl`. A direct host with no IPv4 address opens `postgres.<ref>` on the session pooler. A direct connect that fails with `ENETUNREACH` or `ENOTFOUND` retries that pooler. Stored URLs stay unchanged. A Pulsar connect failure on tenant save returns `pulsar_db_unreachable`.

## Options considered

- Change only the Vercel `PULSAR_DATABASE_URL`. Rejected. Operator admin, visit series, and ledger reads still open the institute direct host.
- Rewrite stored URLs. Rejected. Rule 45 keeps `platform_tenants.database_url` as stored.
- Skip `ensureInstituteDataPlaneColumns` after `ENETUNREACH`. Rejected. Later save steps still need Postgres.

## Consequences

- Tenant save, operator admin, backup, close, fleet review, and visit series share one connect path.
- Runtime cache stays in process memory. Vercel does not write the apply-script cache file.
- Staff see `pulsar_db_unreachable` when Pulsar Postgres cannot open.
- Vitest covers rewrite, pooler pass-through, `ENETUNREACH` fallback, and the new error code.
