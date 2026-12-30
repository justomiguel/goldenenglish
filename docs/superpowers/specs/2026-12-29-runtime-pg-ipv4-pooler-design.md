# Runtime Postgres IPv4 session pooler

**Date:** 2026-12-29
**Status:** Approved

## Understanding

- Staff saved the Nago tenant on CentroListo production. The form showed `db_write_failed`.
- Production logs for `POST /es/admin/tenants/nago` show `ensureInstituteDataPlaneColumns` with `connect ENETUNREACH` to an IPv6 address on port 5432.
- `prepareInstituteDataPlane` opens `PULSAR_DATABASE_URL` with `pg.Client` and the stored URL. The host is `db.<ref>.supabase.co`. That host answers on IPv6. The Vercel runtime in `iad1` has no IPv6 route.
- The same tenant page also logs `ENETUNREACH` for `loadInstituteVisitSeries` and `loadPulsarFleetReview:ledger`. Those reads use Nago's stored `database_url`, which is also a direct host.
- The apply command already opens a direct host with no IPv4 address through the session pooler. Runtime `pg` clients do not.

## Assumptions

- Stored URLs stay as they are. The process rewrites the connect URL in memory.
- A URL that already uses `*.pooler.supabase.com` stays unchanged.
- A direct host that has an IPv4 address stays unchanged, same rule as the apply command.
- When the direct host has no IPv4 address, or the direct connect fails with `ENETUNREACH` or `ENOTFOUND`, the runtime opens `postgres.<ref>` on the session pooler, port 5432, `sslmode=no-verify`.
- Runtime cache lives in process memory. Vercel cannot write `scripts/.institute-pooler-hosts.json`.
- This change does not seed Nago's Google Analytics id.
- Staff still save the tenant from the CentroListo form after the deploy.

## Decisions

- Add a server-only helper that resolves a Postgres URL with the existing `resolveInstituteDatabaseUrl` rules, then returns a connected `pg.Client`.
- Every runtime `new pg.Client({ connectionString })` under `src/lib/pulsar/` uses that helper. That covers tenant save, operator admin, shared-schema provision, backup, close, fleet review, visit series, free-site theme, and operator password sync.
- Keep `platform_tenants.database_url` and `PULSAR_DATABASE_URL` unchanged in env and in the table.
- When `ensureInstituteDataPlaneColumns` cannot open Pulsar Postgres, `savePulsarTenantAction` returns `pulsar_db_unreachable`. The form shows a sentence that names the cause, the next step, and that code.
- Keep `db_write_failed` for a real upsert or unexpected write failure.
- After approval, write `docs/adr/2026-12-29-runtime-pg-ipv4-pooler.md`.
- Extend rule `45-institute-migration-apply.mdc` so runtime Node `pg` follows the same pooler path.

## Options considered

- Change only the Vercel `PULSAR_DATABASE_URL` to the pooler. Rejected: Nago save still opens the institute `database_url` for the operator admin. Visit series and the ledger read would still fail.
- Rewrite stored URLs to the pooler. Rejected: rule 45 forbids rewriting `platform_tenants.database_url`.
- Catch `ENETUNREACH` and skip `ensureInstituteDataPlaneColumns`. Rejected: the next save step still needs Postgres, and a skip hides a real connect failure.

## Surfaces (Web vs PWA)

The CentroListo tenant form is Tier B. It is desktop-only and has no PWA tree.

This change stays on the server connect path and the save error code. It does not change tenant form props, shared hooks, or institute public layouts. Tier A Web and PWA screens keep the same data they already read.

## Proposed plan

1. Write the ADR.
2. Add the runtime connect helper and unit tests for pooler rewrite, unchanged pooler URLs, and `ENETUNREACH` fallback.
3. Switch every `src/lib/pulsar/` `pg.Client` connect to the helper.
4. Map the Pulsar connect failure to `pulsar_db_unreachable` and add `en`, `es`, and `pt` sentences.
5. Update rule 45.
6. Run the targeted Vitest files.

## Risks and mitigation

- A wrong pooler host would block every institute Postgres read. Reuse `SESSION_POOLER_HOSTS` and the existing probe.
- A pooler URL without TLS verify can fail on Vercel. Set `sslmode=no-verify` on the rewritten URL, same as the apply command.
- Probing every pooler host on a cold save can add latency. Keep the in-memory host cache per project ref.
- A generic save sentence hides this cause. Return `pulsar_db_unreachable` and show that code.

## Definition of done

- Saving a project-mode tenant on CentroListo production no longer fails in `ensureInstituteDataPlaneColumns` with `ENETUNREACH`.
- The operator-admin step on that save opens the institute database through the same helper.
- Visit series and ledger reads on the tenant page open through the same helper.
- Stored database URLs stay unchanged.
- A Pulsar Postgres connect failure shows `pulsar_db_unreachable` and a sentence that names the cause.
- Tests cover rewrite, fallback, and the new error code.
- Manual QA (user): save Nago on CentroListo, confirm the form succeeds, then paste the GA id if it is still empty.

## Out of scope

- Seeding Nago's GA measurement id.
- Changing Google Analytics install.
- Rewriting env files or `platform_tenants.database_url`.
- Pulsar SQL migrations.
- Institute product migrations.
