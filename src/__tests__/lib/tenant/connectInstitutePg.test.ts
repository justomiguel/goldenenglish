import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  connectInstitutePg,
  resetInstitutePgPoolerCache,
  type ConnectInstitutePgDeps,
} from "@/lib/tenant/connectInstitutePg";

// REGRESSION CHECK: Runtime pg must open a direct Supabase host with no IPv4
// through the session pooler. Stored URLs stay unchanged.

const DIRECT = "postgresql://postgres:secret@db.abcproject.supabase.co:5432/postgres";
const POOLER =
  "postgresql://postgres.abcproject:secret@aws-1-us-west-2.pooler.supabase.com:5432/postgres";

function unreachable(): Error & { code: string } {
  const err = new Error("connect ENETUNREACH 2600:1f13:5fd:be00::114a:5432") as Error & {
    code: string;
  };
  err.code = "ENETUNREACH";
  return err;
}

describe("connectInstitutePg", () => {
  beforeEach(() => {
    resetInstitutePgPoolerCache();
  });

  it("keeps a direct host that already has IPv4", async () => {
    const deps: ConnectInstitutePgDeps = {
      hasIpv4: async () => true,
      canConnect: async () => false,
      createClient: (connectionString) => ({
        connectionString,
        connect: async () => undefined,
        end: async () => undefined,
        query: async () => ({ rows: [] }),
      }),
    };

    const client = await connectInstitutePg(DIRECT, undefined, deps);
    expect(client.connectionString).toBe(DIRECT);
  });

  it("opens a pooler URL as stored", async () => {
    const connect = vi.fn(async () => undefined);
    const deps: ConnectInstitutePgDeps = {
      hasIpv4: async () => false,
      canConnect: async () => false,
      createClient: (connectionString) => ({
        connectionString,
        connect,
        end: async () => undefined,
        query: async () => ({ rows: [] }),
      }),
    };

    const client = await connectInstitutePg(POOLER, undefined, deps);
    expect(client.connectionString).toBe(POOLER);
    expect(connect).toHaveBeenCalledOnce();
  });

  it("rewrites a direct host with no IPv4 to the session pooler", async () => {
    const opened: string[] = [];
    const deps: ConnectInstitutePgDeps = {
      hasIpv4: async () => false,
      canConnect: async (url) => url.includes("aws-1-us-west-2.pooler.supabase.com"),
      createClient: (connectionString) => ({
        connectionString,
        connect: async () => {
          opened.push(connectionString);
        },
        end: async () => undefined,
        query: async () => ({ rows: [] }),
      }),
    };

    const client = await connectInstitutePg(DIRECT, undefined, deps);
    expect(new URL(client.connectionString).hostname).toBe("aws-1-us-west-2.pooler.supabase.com");
    expect(new URL(client.connectionString).username).toBe("postgres.abcproject");
    expect(opened).toHaveLength(1);
    expect(opened[0]).toContain("pooler.supabase.com");
  });

  it("retries the session pooler after a direct connect fails with ENETUNREACH", async () => {
    const opened: string[] = [];
    const deps: ConnectInstitutePgDeps = {
      hasIpv4: async () => true,
      canConnect: async (url) => url.includes("pooler.supabase.com"),
      createClient: (connectionString) => ({
        connectionString,
        connect: async () => {
          opened.push(connectionString);
          if (connectionString.includes("db.abcproject.supabase.co")) throw unreachable();
        },
        end: async () => undefined,
        query: async () => ({ rows: [] }),
      }),
    };

    const client = await connectInstitutePg(DIRECT, undefined, deps);
    expect(opened[0]).toContain("db.abcproject.supabase.co");
    expect(new URL(client.connectionString).hostname).toContain("pooler.supabase.com");
  });
});
