import {
  bundleErrorFromMessage,
  type BundleErrorCode,
  type BundleFailure,
} from "@/lib/billing/bundlePricing/bundleErrorCode";
import { resolveBundleToday } from "@/lib/billing/bundlePricing/bundleMonths";
import type { BundleRow } from "@/lib/billing/bundlePricing/bundleRows";
import { getInstituteTimeZone } from "@/lib/datetime/instituteTimeZone";
import { logServerWarn, logSupabaseClientError } from "@/lib/logging/serverActionLog";

export type BundleDbError = { message?: string; code?: string };
type DbResult = { data: unknown; error: BundleDbError | null };

export class BundleDbFailure extends Error {
  constructor(readonly dbError: BundleDbError) {
    super(dbError.message ?? "bundle_db_error");
  }
}

/** Returns the rows or throws `BundleDbFailure`. */
export async function bundleRows(query: PromiseLike<DbResult>): Promise<BundleRow[]> {
  const { data, error } = await query;
  if (error) throw new BundleDbFailure(error);
  return Array.isArray(data) ? (data as BundleRow[]) : [];
}

export async function bundleCount(
  query: PromiseLike<{ count: number | null; error: BundleDbError | null }>,
): Promise<number> {
  const { count, error } = await query;
  if (error) throw new BundleDbFailure(error);
  return count ?? 0;
}

const PAGE = 1000;

/** Walks pages until the filtered set ends. The query must have a stable order. */
export async function allBundleRows(
  page: (from: number, to: number) => PromiseLike<DbResult>,
): Promise<BundleRow[]> {
  const out: BundleRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await bundleRows(page(from, from + PAGE - 1));
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

export async function bundleFail(
  scope: string,
  code: BundleErrorCode,
  meta: Record<string, unknown> = {},
): Promise<BundleFailure> {
  await logServerWarn(scope, { code, ...meta });
  return { ok: false, code };
}

export async function bundleDbFail(
  scope: string,
  err: unknown,
  fallback: BundleErrorCode,
  meta: Record<string, unknown> = {},
): Promise<BundleFailure> {
  const dbError: BundleDbError =
    err instanceof BundleDbFailure ? err.dbError : { message: err instanceof Error ? err.message : String(err) };
  const code = bundleErrorFromMessage(dbError.message, fallback);
  await logSupabaseClientError(scope, dbError, { code, ...meta });
  return { ok: false, code };
}

export function bundleToday(now: Date = new Date()): string {
  return resolveBundleToday(now, getInstituteTimeZone());
}
