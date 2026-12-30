import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { connectMock } = vi.hoisted(() => ({
  connectMock: vi.fn(),
}));

vi.mock("@/lib/tenant/connectInstitutePg", () => ({
  connectInstitutePg: (...args: unknown[]) => connectMock(...args),
}));

import { prepareInstituteDataPlane } from "@/lib/pulsar/prepareInstituteDataPlane";

// REGRESSION CHECK: Tenant save must name a Pulsar Postgres connect failure.
// A generic db_write_failed hides ENETUNREACH from staff.

describe("prepareInstituteDataPlane", () => {
  const previousUrl = process.env.PULSAR_DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PULSAR_DATABASE_URL = "postgresql://postgres:secret@db.abcproject.supabase.co:5432/postgres";
  });

  afterEach(() => {
    process.env.PULSAR_DATABASE_URL = previousUrl;
  });

  it("returns pulsar_db_unreachable when Pulsar Postgres cannot open", async () => {
    const err = Object.assign(new Error("connect ENETUNREACH"), { code: "ENETUNREACH" });
    connectMock.mockRejectedValue(err);

    const result = await prepareInstituteDataPlane({
      dataMode: "project",
      databaseUrl: "postgresql://postgres:secret@db.nago.supabase.co:5432/postgres",
    });

    expect(result).toEqual({ ok: false, errorCode: "pulsar_db_unreachable" });
  });

  it("returns db_write_failed when Pulsar Postgres opens and the column query fails", async () => {
    connectMock.mockResolvedValue({
      connect: async () => undefined,
      end: async () => undefined,
      query: async () => {
        throw new Error("column_write_failed");
      },
      connectionString: "postgresql://example",
    });

    const result = await prepareInstituteDataPlane({
      dataMode: "project",
      databaseUrl: "postgresql://postgres:secret@db.nago.supabase.co:5432/postgres",
    });

    expect(result).toEqual({ ok: false, errorCode: "db_write_failed" });
  });
});
