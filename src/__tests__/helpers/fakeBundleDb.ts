import type { SupabaseClient } from "@supabase/supabase-js";

export type FakeRow = Record<string, unknown>;
type FakeError = { message: string; code?: string };
type RpcHandler = (args: FakeRow) => { data?: unknown; error?: FakeError | null };

/** In-memory Supabase stand-in. Each call owns its tables. */
export function fakeBundleDb(
  seed: Record<string, FakeRow[]> = {},
  rpc: Record<string, RpcHandler> = {},
) {
  const tables: Record<string, FakeRow[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [k, v.map((r) => ({ ...r }))]),
  );
  /** Key: table name, or `table:op` such as `payments:insert`. */
  const errors: Record<string, FakeError> = {};
  const rpcCalls: { fn: string; args: FakeRow }[] = [];
  let seq = 0;

  function from(table: string) {
    const filters: ((r: FakeRow) => boolean)[] = [];
    let op = "select";
    let payload: FakeRow[] = [];
    let patch: FakeRow = {};
    let conflict = "id";
    let head = false;
    let slice: [number, number] | null = null;
    let sort: [string, boolean] | null = null;

    const run = () => {
      const error = errors[`${table}:${op}`] ?? errors[table];
      if (error) return { data: null, error, count: null };
      const all = (tables[table] ??= []);
      let rows = all.filter((r) => filters.every((f) => f(r)));
      if (op === "insert") {
        rows = payload.map((r) => ({ id: `new-${++seq}`, ...r }));
        all.push(...rows);
      } else if (op === "upsert") {
        const keys = conflict.split(",").map((k) => k.trim());
        rows = payload.map((r) => {
          const hit = all.find((x) => keys.every((k) => x[k] === r[k]));
          if (hit) return Object.assign(hit, r);
          const row = { id: `new-${++seq}`, ...r };
          all.push(row);
          return row;
        });
      } else if (op === "update") {
        rows.forEach((r) => Object.assign(r, patch));
      } else if (op === "delete") {
        tables[table] = all.filter((r) => !rows.includes(r));
      }
      const count = rows.length;
      if (sort) {
        const [col, asc] = sort;
        rows = [...rows].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (asc ? 1 : -1));
      }
      if (slice) rows = rows.slice(slice[0], slice[1] + 1);
      return { data: head ? null : rows, error: null, count };
    };
    const add = (f: (r: FakeRow) => boolean) => {
      filters.push(f);
      return q;
    };
    const cmp = (c: string, v: unknown) =>
      typeof v === "number" ? Number(q0(c)) - v : String(q0(c)).localeCompare(String(v));
    let cur: FakeRow = {};
    const q0 = (c: string) => cur[c];
    const rel = (c: string, v: unknown, ok: (n: number) => boolean) =>
      add((r) => {
        cur = r;
        return ok(cmp(c, v));
      });
    const list = (p: FakeRow | FakeRow[]) => (Array.isArray(p) ? p : [p]);
    const one = (strict: boolean) => {
      const res = run();
      if (res.error) return Promise.resolve(res);
      const row = res.data?.[0] ?? null;
      if (!row && strict) return Promise.resolve({ data: null, error: { message: "none", code: "PGRST116" } });
      return Promise.resolve({ data: row, error: null });
    };
    const q = {
      select: (_c?: string, o?: { head?: boolean }) => ((head = Boolean(o?.head)), q),
      insert: (p: FakeRow | FakeRow[]) => ((op = "insert"), (payload = list(p)), q),
      upsert: (p: FakeRow | FakeRow[], o?: { onConflict?: string }) => (
        (op = "upsert"), (payload = list(p)), (conflict = o?.onConflict ?? "id"), q
      ),
      update: (p: FakeRow) => ((op = "update"), (patch = p), q),
      delete: () => ((op = "delete"), q),
      eq: (c: string, v: unknown) => add((r) => r[c] === v),
      neq: (c: string, v: unknown) => add((r) => r[c] !== v),
      in: (c: string, v: unknown[]) => add((r) => v.includes(r[c])),
      is: (c: string, v: unknown) => add((r) => (r[c] ?? null) === v),
      not: (c: string, _o: string, v: unknown) => add((r) => (r[c] ?? null) !== v),
      gte: (c: string, v: unknown) => rel(c, v, (n) => n >= 0),
      gt: (c: string, v: unknown) => rel(c, v, (n) => n > 0),
      lte: (c: string, v: unknown) => rel(c, v, (n) => n <= 0),
      lt: (c: string, v: unknown) => rel(c, v, (n) => n < 0),
      or: () => q,
      ilike: () => q,
      contains: () => q,
      order: (c: string, o?: { ascending?: boolean }) => ((sort ??= [c, o?.ascending ?? true]), q),
      limit: (n: number) => ((slice = [0, n - 1]), q),
      range: (a: number, b: number) => ((slice = [a, b]), q),
      maybeSingle: () => one(false),
      single: () => one(true),
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(ok, ko),
    };
    return q;
  }

  const client = {
    from,
    rpc: async (fn: string, args: FakeRow = {}) => {
      rpcCalls.push({ fn, args });
      const res = rpc[fn]?.(args) ?? {};
      return { data: res.data ?? null, error: res.error ?? null };
    },
  };
  return { client: client as unknown as SupabaseClient, tables, errors, rpcCalls, rpc };
}
