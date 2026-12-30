/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();
const loadAdminSectionCollectionsView = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/billing/loadAdminSectionCollectionsView", () => ({
  loadAdminSectionCollectionsView: (...args: unknown[]) => loadAdminSectionCollectionsView(...args),
}));

import { loadAdminCohortCollectionsOverview } from "@/lib/billing/loadAdminCohortCollectionsOverview";

// REGRESSION CHECK: the cohort overview loads charges once and passes them to each section view.

describe("loadAdminCohortCollectionsOverview bundle charges", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes the preloaded index into each section view", async () => {
    const charges = indexBundleCharges(["sec-a"], "CLP", []);
    loadBundleCharges.mockResolvedValue(charges);
    loadAdminSectionCollectionsView.mockResolvedValue({
      sectionId: "sec-a",
      sectionName: "A",
      cohortId: "c1",
      cohortName: "2026",
      year: 2026,
      todayMonth: 6,
      sectionStartsOn: "2026-01-01",
      sectionEndsOn: "2026-12-31",
      monthlyFeeChargeMode: "prorate_by_classes",
      students: [],
      kpis: {
        paid: 0,
        pendingReview: 0,
        overdue: 0,
        upcoming: 0,
        expectedYear: 0,
        collectionRatio: 0,
        totalStudents: 0,
        overdueStudents: 0,
        health: "watch",
      },
    });
    const from = vi.fn((table: string) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        in: vi.fn(() => chain),
        is: vi.fn(() => chain),
        order: vi.fn(() => chain),
        limit: vi.fn(() => chain),
        maybeSingle: vi.fn().mockResolvedValue({
          data: table === "academic_cohorts" ? { id: "c1", name: "2026" } : null,
          error: null,
        }),
        then: (resolve: (v: unknown) => void) =>
          resolve({
            data: table === "academic_sections" ? [{ id: "sec-a", name: "A", archived_at: null }] : [],
            error: null,
          }),
      };
      return chain;
    });
    await loadAdminCohortCollectionsOverview({ from } as never, "c1", { todayYear: 2026, todayMonth: 6 });
    expect(loadBundleCharges).toHaveBeenCalledWith({ sectionIds: ["sec-a"] });
    expect(loadAdminSectionCollectionsView).toHaveBeenCalledWith(
      expect.anything(),
      "sec-a",
      expect.objectContaining({ bundleCharges: charges }),
    );
  });
});
