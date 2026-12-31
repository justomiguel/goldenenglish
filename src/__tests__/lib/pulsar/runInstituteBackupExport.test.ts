/** @vitest-environment node */
// Subject: backup export opens a bound institute client for shared-schema storage.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  readBackupJobMock,
  writeBackupJobMock,
  loadTenantMock,
  connectInstitutePgMock,
  createBoundInstituteAdminClientMock,
  buildInstituteBackupFilesMock,
  sealBackupMock,
  packBackupFilesMock,
  uploadBackupObjectMock,
  signBackupObjectMock,
  createPulsarAdminClientMock,
} = vi.hoisted(() => ({
  readBackupJobMock: vi.fn(),
  writeBackupJobMock: vi.fn(),
  loadTenantMock: vi.fn(),
  connectInstitutePgMock: vi.fn(),
  createBoundInstituteAdminClientMock: vi.fn(),
  buildInstituteBackupFilesMock: vi.fn(),
  sealBackupMock: vi.fn(),
  packBackupFilesMock: vi.fn(),
  uploadBackupObjectMock: vi.fn(),
  signBackupObjectMock: vi.fn(),
  createPulsarAdminClientMock: vi.fn(),
}));

vi.mock("@/lib/pulsar/backup/backupJobStore", () => ({
  readBackupJob: (...args: unknown[]) => readBackupJobMock(...args),
  writeBackupJob: (...args: unknown[]) => writeBackupJobMock(...args),
  uploadBackupObject: (...args: unknown[]) => uploadBackupObjectMock(...args),
  signBackupObject: (...args: unknown[]) => signBackupObjectMock(...args),
}));

vi.mock("@/lib/pulsar/pulsarTenantStore", () => ({
  loadPulsarTenantBySlugForAdmin: (...args: unknown[]) => loadTenantMock(...args),
}));

vi.mock("@/lib/tenant/connectInstitutePg", () => ({
  connectInstitutePg: (...args: unknown[]) => connectInstitutePgMock(...args),
}));

vi.mock("@/lib/supabase/createBoundInstituteAdminClient", () => ({
  createBoundInstituteAdminClient: (...args: unknown[]) =>
    createBoundInstituteAdminClientMock(...args),
}));

vi.mock("@/lib/pulsar/backup/buildInstituteBackup", () => ({
  buildInstituteBackupFiles: (...args: unknown[]) => buildInstituteBackupFilesMock(...args),
}));

vi.mock("@/lib/pulsar/backup/backupArchive", () => ({
  backupFileName: () => "club.cbk",
  packBackupFiles: (...args: unknown[]) => packBackupFilesMock(...args),
  sealBackup: (...args: unknown[]) => sealBackupMock(...args),
}));

vi.mock("@/lib/supabase/pulsar", () => ({
  createPulsarAdminClient: () => createPulsarAdminClientMock(),
}));

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerActionException: vi.fn(),
}));

import { runInstituteBackupExport } from "@/lib/pulsar/backup/runInstituteBackupExport";

describe("runInstituteBackupExport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    readBackupJobMock.mockResolvedValue({
      id: "job-1",
      activity: [],
      status: "running",
    });
    writeBackupJobMock.mockResolvedValue(undefined);
    loadTenantMock.mockResolvedValue({
      slug: "club",
      databaseUrl: "postgres://example",
      dataMode: "shared_schema",
      postgresSchema: "tenant_club",
      supabaseUrl: "https://shared.supabase.co",
      supabaseServiceRoleKey: "srv",
    });
    connectInstitutePgMock.mockResolvedValue({
      query: async () => ({ rows: [] }),
      end: async () => undefined,
    });
    createBoundInstituteAdminClientMock.mockReturnValue({
      storage: {
        listBuckets: async () => ({ data: [{ id: "landing-media" }], error: null }),
        from: () => ({
          list: async () => ({ data: [], error: null }),
          download: async () => ({ data: null, error: { message: "missing" } }),
        }),
      },
    });
    buildInstituteBackupFilesMock.mockResolvedValue({ files: [], lastMigration: "001" });
    packBackupFilesMock.mockReturnValue(new Uint8Array([1]));
    sealBackupMock.mockResolvedValue(new Uint8Array([2]));
    uploadBackupObjectMock.mockResolvedValue(true);
    signBackupObjectMock.mockResolvedValue("https://example.test/file");
    createPulsarAdminClientMock.mockReturnValue({
      from: () => ({ insert: async () => ({ error: null }) }),
    });
  });

  it("lists storage through the bound institute client", async () => {
    await runInstituteBackupExport({
      jobId: "job-1",
      ownerId: "owner-1",
      email: "owner@example.com",
      slug: "club",
      passphrase: "secret",
    });
    expect(createBoundInstituteAdminClientMock).toHaveBeenCalledWith(
      expect.objectContaining({
        dataMode: "shared_schema",
        postgresSchema: "tenant_club",
      }),
    );
  });
});
