/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { applyTrialConvertGatewayCapture } from "@/lib/register/applyTrialConvertGatewayCapture";

// REGRESSION CHECK: trial conversion into the plan cohort returns bundle_not_available.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
}));
vi.mock("@/lib/i18n/dictionaries", () => ({
  getDictionary: async () => ({}),
  defaultLocale: "es",
}));
vi.mock("@/lib/register/acceptRegistrationLead", () => ({
  acceptRegistrationLead: vi.fn(),
}));
vi.mock("@/lib/register/notifyTrialConvertMails", () => ({
  notifyTrialConvertMails: vi.fn(),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
vi.mock("@/lib/billing/recordTrialCreditApplied", () => ({
  recordTrialCreditApplied: vi.fn(),
}));
vi.mock("@/lib/register/grantConvertClassPack", () => ({
  grantConvertClassPack: vi.fn(),
}));

describe("applyTrialConvertGatewayCapture bundle block", () => {
  it("rejects a conversion into the plan cohort", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          intent: "trial",
          status: "new",
          dni: "12345678",
          trial_convert_expires_at: "2027-12-31T00:00:00Z",
          fee_snapshot: {
            kind: "join_package",
            total: 10000,
            currency: "CLP",
            sectionIds: ["w1"],
          },
          first_name: "Ana",
          last_name: "Perez",
        },
      ],
    });
    await expect(
      applyTrialConvertGatewayCapture({
        admin: db.client,
        registrationId: "reg",
        gatewayAmount: 10000,
        gatewayCurrency: "CLP",
        locale: "es",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_not_available" });
    expect(db.tables.registrations[0].fee_captured).not.toBe(true);
  });
});
