/** @vitest-environment node */
// REGRESSION CHECK: plan actions refuse a bad payload and a non-admin session.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  assignBundleSectionsAction,
  deleteBundleGroupAction,
  saveBundleGroupAction,
  saveBundleInclusionsAction,
  saveBundlePlanSettingsAction,
} from "@/app/[locale]/dashboard/admin/academic/bundlePlanActions";

const adminBundleClient = vi.fn();
const saveBundlePlanSettings = vi.fn();
const saveBundleGroup = vi.fn();
const deleteBundleGroup = vi.fn();
const assignBundleSections = vi.fn();
const saveBundleInclusions = vi.fn();
const recordSystemAudit = vi.fn();
const revalidateAcademicSurfaces = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/adminBundleClient", () => ({
  adminBundleClient: (...args: unknown[]) => adminBundleClient(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/saveBundlePlanSettings", () => ({
  saveBundlePlanSettings: (...args: unknown[]) => saveBundlePlanSettings(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/saveBundleGroup", () => ({
  saveBundleGroup: (...args: unknown[]) => saveBundleGroup(...args),
  deleteBundleGroup: (...args: unknown[]) => deleteBundleGroup(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/assignBundleSections", () => ({
  assignBundleSections: (...args: unknown[]) => assignBundleSections(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/saveBundleInclusions", () => ({
  saveBundleInclusions: (...args: unknown[]) => saveBundleInclusions(...args),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: (...args: unknown[]) => recordSystemAudit(...args),
}));
vi.mock("@/app/[locale]/dashboard/admin/academic/revalidatePaths", () => ({
  revalidateAcademicSurfaces: (...args: unknown[]) => revalidateAcademicSurfaces(...args),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerActionException: vi.fn() }));

const admin = { from: vi.fn() };

describe("bundlePlanActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminBundleClient.mockResolvedValue({ ok: true, admin, actorId: "admin" });
    saveBundlePlanSettings.mockResolvedValue({ ok: true });
    saveBundleGroup.mockResolvedValue({ ok: true, id: "g1" });
    deleteBundleGroup.mockResolvedValue({ ok: true });
    assignBundleSections.mockResolvedValue({ ok: true });
    saveBundleInclusions.mockResolvedValue({ ok: true });
  });

  it("saves plan settings and audits the change", async () => {
    await expect(
      saveBundlePlanSettingsAction({
        locale: "en",
        cohortId: "cohort",
        isActive: true,
        dropInAmount: 9000,
        allowDiscountRequest: true,
      }),
    ).resolves.toEqual({ ok: true });
    expect(recordSystemAudit).toHaveBeenCalled();
    expect(revalidateAcademicSurfaces).toHaveBeenCalledWith("en");
  });

  it("saves, deletes, assigns, and sets inclusions", async () => {
    await expect(
      saveBundleGroupAction({
        locale: "en",
        cohortId: "cohort",
        name: "A",
        role: "addon",
        unit: "section",
        tiers: [{ units: 1, amount: 10 }],
        reviewWithOtherPrograms: false,
      }),
    ).resolves.toEqual({ ok: true, id: "g1" });
    await expect(
      deleteBundleGroupAction({ locale: "en", cohortId: "cohort", groupId: "g1" }),
    ).resolves.toEqual({ ok: true });
    await expect(
      assignBundleSectionsAction({
        locale: "en",
        cohortId: "cohort",
        rows: [{ sectionId: "w1", groupId: "g1", dropInEnabled: true }],
      }),
    ).resolves.toEqual({ ok: true });
    await expect(
      saveBundleInclusionsAction({
        locale: "en",
        cohortId: "cohort",
        sectionId: "t1",
        includedIds: ["w1"],
      }),
    ).resolves.toEqual({ ok: true });
  });

  it("rejects a bad payload and a forbidden session", async () => {
    await expect(saveBundlePlanSettingsAction({})).resolves.toEqual({
      ok: false,
      code: "bundle_request_invalid",
    });
    adminBundleClient.mockResolvedValueOnce({ ok: false, code: "bundle_forbidden" });
    await expect(
      deleteBundleGroupAction({ locale: "en", cohortId: "cohort", groupId: "g1" }),
    ).resolves.toEqual({ ok: false, code: "bundle_forbidden" });
  });
});
