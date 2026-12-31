/** @vitest-environment node */
// Subject: loadEnabledPaymentProviders reads shared-schema gateway rows.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { createBoundInstituteAdminClientMock } = vi.hoisted(() => ({
  createBoundInstituteAdminClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/createBoundInstituteAdminClient", () => ({
  createBoundInstituteAdminClient: (...args: unknown[]) =>
    createBoundInstituteAdminClientMock(...args),
}));

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
}));

import { loadEnabledPaymentProviders } from "@/lib/pulsar/loadEnabledPaymentProviders";
import type { PulsarTenantRecord } from "@/lib/pulsar/pulsarTenantMapper";

function tenant(overrides: Partial<PulsarTenantRecord> = {}): PulsarTenantRecord {
  return {
    slug: "matiss",
    displayName: "MATISS",
    isEnabled: true,
    updatedAt: null,
    hosts: ["matiss.cl"],
    supabaseUrl: "https://shared.supabase.co",
    supabaseAnonKey: "anon",
    supabaseServiceRoleKey: "srv",
    databaseUrl: null,
    brandThemeSlug: "matiss",
    mailTenant: "matiss.cl",
    resendFromEmail: null,
    resendApiKey: null,
    publicUrl: "https://matiss.cl",
    paymentGatewaySecretEncryptionKey: null,
    whatsappAccessToken: null,
    whatsappPhoneNumberId: null,
    whatsappClassReminderTemplateName: null,
    vapidPublicKey: null,
    vapidPrivateKey: null,
    vapidContactEmail: null,
    googleMapsApiKey: null,
    googleMapsMapId: null,
    kvRestApiUrl: null,
    kvRestApiToken: null,
    debugLogin: false,
    skipInitialSiteSetup: false,
    dataMode: "shared_schema",
    postgresSchema: "tenant_matiss",
    ...overrides,
  };
}

describe("loadEnabledPaymentProviders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads enabled providers for a shared-schema tenant", async () => {
    createBoundInstituteAdminClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            limit: async () => ({ data: [{ provider: "flow" }], error: null }),
          }),
        }),
      }),
    });

    await expect(loadEnabledPaymentProviders(tenant())).resolves.toEqual(["flow"]);
    expect(createBoundInstituteAdminClientMock).toHaveBeenCalledWith(
      expect.objectContaining({
        dataMode: "shared_schema",
        postgresSchema: "tenant_matiss",
      }),
    );
  });
});
