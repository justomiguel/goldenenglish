import "server-only";

import { lookup } from "node:dns/promises";
import pg, { type Client } from "pg";
import {
  projectRefFromDirectHost,
  resolveInstituteDatabaseUrl,
} from "@/lib/tenant/institutePoolerUrl";

export type InstitutePgClient = {
  connectionString: string;
  connect: () => Promise<void>;
  end: () => Promise<void>;
  query: Client["query"];
};

export type ConnectInstitutePgDeps = {
  hasIpv4: (hostname: string) => Promise<boolean>;
  canConnect: (url: string) => Promise<boolean>;
  createClient: (
    connectionString: string,
    connectionTimeoutMillis?: number,
  ) => InstitutePgClient;
};

const poolerHostByRef = new Map<string, string>();

export function resetInstitutePgPoolerCache(): void {
  poolerHostByRef.clear();
}

function errorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) return String(err.code);
  if (err instanceof Error) {
    if (err.message.includes("ENETUNREACH")) return "ENETUNREACH";
    if (err.message.includes("ENOTFOUND")) return "ENOTFOUND";
  }
  return "";
}

function isUnreachableDirectHost(err: unknown): boolean {
  const code = errorCode(err);
  return code === "ENETUNREACH" || code === "ENOTFOUND";
}

function hostnameOf(databaseUrl: string): string {
  try {
    return new URL(databaseUrl).hostname;
  } catch {
    return "";
  }
}

async function defaultHasIpv4(hostname: string): Promise<boolean> {
  try {
    await lookup(hostname, { family: 4 });
    return true;
  } catch {
    return false;
  }
}

async function defaultCanConnect(url: string): Promise<boolean> {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 8000 });
  try {
    await client.connect();
    await client.query("select 1");
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => undefined);
  }
}

function defaultCreateClient(
  connectionString: string,
  connectionTimeoutMillis?: number,
): InstitutePgClient {
  const client = new pg.Client({
    connectionString,
    ...(connectionTimeoutMillis ? { connectionTimeoutMillis } : {}),
  });
  return {
    connectionString,
    connect: () => client.connect(),
    end: () => client.end(),
    query: client.query.bind(client) as Client["query"],
  };
}

const defaultDeps: ConnectInstitutePgDeps = {
  hasIpv4: defaultHasIpv4,
  canConnect: defaultCanConnect,
  createClient: defaultCreateClient,
};

async function resolveConnectUrl(
  databaseUrl: string,
  deps: ConnectInstitutePgDeps,
  forcePooler: boolean,
): Promise<string> {
  return resolveInstituteDatabaseUrl(databaseUrl, {
    hasIpv4: forcePooler ? async () => false : deps.hasIpv4,
    canConnect: deps.canConnect,
    readCache: (ref) => poolerHostByRef.get(ref) ?? null,
    writeCache: (ref, host) => {
      poolerHostByRef.set(ref, host);
    },
  });
}

async function openClient(
  connectionString: string,
  connectionTimeoutMillis: number | undefined,
  deps: ConnectInstitutePgDeps,
): Promise<InstitutePgClient> {
  const client = deps.createClient(connectionString, connectionTimeoutMillis);
  try {
    await client.connect();
    return client;
  } catch (err) {
    await client.end().catch(() => undefined);
    throw err;
  }
}

/** Opens Postgres. A direct Supabase host with no IPv4 route uses the session pooler. */
export async function connectInstitutePg(
  databaseUrl: string,
  connectionTimeoutMillis?: number,
  deps: ConnectInstitutePgDeps = defaultDeps,
): Promise<InstitutePgClient> {
  const resolved = await resolveConnectUrl(databaseUrl, deps, false);
  try {
    return await openClient(resolved, connectionTimeoutMillis, deps);
  } catch (err) {
    const ref = projectRefFromDirectHost(hostnameOf(databaseUrl));
    if (!ref || !isUnreachableDirectHost(err)) throw err;
    const poolerUrl = await resolveConnectUrl(databaseUrl, deps, true);
    if (poolerUrl === resolved) throw err;
    return openClient(poolerUrl, connectionTimeoutMillis, deps);
  }
}
