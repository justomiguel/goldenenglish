/**
 * In-memory limit for the public document lookup on registration.
 *
 * Each server instance keeps its own Map, so this is not a strict global limit.
 * It has the same trade-off as `loginIdentifierRateLimit`.
 * The budget covers live typing and several families behind one school network.
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_LOOKUPS = 60;

interface Bucket {
  count: number;
  windowStart: number;
}

const buckets = new Map<string, Bucket>();

export interface CheckRegistrationLookupRateLimitInput {
  ip: string | null;
  tenantSlug: string | null;
  /** Injected for tests. */
  now?: () => number;
  /** Injected for tests. */
  store?: Map<string, Bucket>;
}

function dropExpired(store: Map<string, Bucket>, ts: number): void {
  for (const [key, bucket] of store) {
    if (ts - bucket.windowStart >= WINDOW_MS) store.delete(key);
  }
}

/** Counts one lookup. Returns false when the budget is used. */
export function checkRegistrationLookupRateLimit({
  ip,
  tenantSlug,
  now = Date.now,
  store = buckets,
}: CheckRegistrationLookupRateLimitInput): boolean {
  const key = `${tenantSlug ?? "default"}|${ip ?? "unknown"}`;
  const ts = now();
  const bucket = store.get(key);

  if (!bucket || ts - bucket.windowStart >= WINDOW_MS) {
    dropExpired(store, ts);
    store.set(key, { count: 1, windowStart: ts });
    return true;
  }
  if (bucket.count >= MAX_LOOKUPS) return false;
  bucket.count += 1;
  return true;
}

export const REGISTRATION_LOOKUP_RATE_LIMIT = { WINDOW_MS, MAX_LOOKUPS } as const;
