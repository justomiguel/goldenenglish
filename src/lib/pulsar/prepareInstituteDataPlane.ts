import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { logServerActionException } from "@/lib/logging/serverActionLog";
import { provisionSharedInstituteSchema } from "@/lib/pulsar/provisionSharedInstituteSchema";
import { connectInstitutePg, type InstitutePgClient } from "@/lib/tenant/connectInstitutePg";

const ROOT = process.cwd();

export async function prepareInstituteDataPlane(
  record: {
    dataMode?: string | null;
    databaseUrl: string | null;
    postgresSchema?: string | null;
  },
  ownerId?: string | null,
): Promise<{ ok: true; pulsarDatabaseUrl: string } | { ok: false; errorCode: string }> {
  const pulsarDatabaseUrl = process.env.PULSAR_DATABASE_URL?.trim() ?? "";
  if (pulsarDatabaseUrl) {
    const columns = await ensureInstituteDataPlaneColumns(pulsarDatabaseUrl);
    if (!columns.ok) return { ok: false, errorCode: columns.errorCode };
  }
  if (record.dataMode === "shared_schema" && record.databaseUrl && record.postgresSchema) {
    const provisioned = await provisionSharedInstituteSchema({
      databaseUrl: record.databaseUrl,
      postgresSchema: record.postgresSchema,
      ownerId,
    });
    if (!provisioned.ok) return provisioned;
  }
  return { ok: true, pulsarDatabaseUrl };
}

export async function ensureInstituteDataPlaneColumns(
  databaseUrl: string,
): Promise<
  { ok: true } | { ok: false; errorCode: "pulsar_db_unreachable" | "db_write_failed" }
> {
  let client: InstitutePgClient | undefined;
  try {
    client = await connectInstitutePg(databaseUrl);
    const sql = readFileSync(
      path.join(ROOT, "supabase/pulsar-migrations/006_institute_data_plane.sql"),
      "utf8",
    );
    await client.query(sql);
    return { ok: true };
  } catch (err) {
    logServerActionException("ensureInstituteDataPlaneColumns", err);
    return {
      ok: false,
      errorCode: client ? "db_write_failed" : "pulsar_db_unreachable",
    };
  } finally {
    await client?.end().catch(() => undefined);
  }
}
