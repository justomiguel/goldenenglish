/** @vitest-environment node */
// REGRESSION CHECK: open sets start at the current month and hide students outside the plan.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadStudentBundleAgreementSets } from "@/lib/billing/bundlePricing/server/loadStudentBundleAgreementSets";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

const loadBundlePlan = vi.fn();
const bundleMonthOf = vi.fn();

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/billing/bundlePricing/server/loadBundlePlan", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/bundlePricing/server/loadBundlePlan")>();
  return {
    ...actual,
    loadBundlePlan: (...args: unknown[]) => loadBundlePlan(...args),
  };
});
vi.mock("@/lib/billing/bundlePricing/bundleMonths", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/bundlePricing/bundleMonths")>();
  return {
    ...actual,
    bundleMonthOf: (...args: unknown[]) => bundleMonthOf(...args),
  };
});

const enrolled = {
  section_enrollments: [
    { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-15T12:00:00Z" },
  ],
};

describe("loadStudentBundleAgreementSets", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    const plan = await vi.importActual<typeof import("@/lib/billing/bundlePricing/server/loadBundlePlan")>(
      "@/lib/billing/bundlePricing/server/loadBundlePlan",
    );
    const months = await vi.importActual<typeof import("@/lib/billing/bundlePricing/bundleMonths")>(
      "@/lib/billing/bundlePricing/bundleMonths",
    );
    loadBundlePlan.mockReset();
    bundleMonthOf.mockReset();
    loadBundlePlan.mockImplementation(plan.loadBundlePlan);
    bundleMonthOf.mockImplementation(months.bundleMonthOf);
  });
  afterEach(() => vi.useRealTimers());

  it("hides a student with no plan", async () => {
    const db = fakeBundleDb();
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({ kind: "hidden" });
  });

  it("hides an inactive plan and a student with no enrollment", async () => {
    const inactive = bundleDbFixture({}, bundlePlanFixture({ isActive: false }));
    await expect(loadStudentBundleAgreementSets(inactive.client, "stu")).resolves.toEqual({ kind: "hidden" });
    const empty = bundleDbFixture();
    await expect(loadStudentBundleAgreementSets(empty.client, "stu")).resolves.toEqual({ kind: "hidden" });
  });

  it("returns the open set for the current enrollment", async () => {
    const db = bundleDbFixture(enrolled);
    const loaded = await loadStudentBundleAgreementSets(db.client, "stu");
    expect(loaded.kind).toBe("ready");
    if (loaded.kind !== "ready") return;
    expect(loaded.sets[0]?.sectionKey).toBe("w1");
    expect(loaded.sets[0]?.months.map((month) => month.month)).toEqual([1, 2]);
  });

  it("returns an error after the student is in the plan cohort and a later read fails", async () => {
    const db = bundleDbFixture(enrolled);
    db.errors.student_bundle_month_charges = { message: "boom", code: "XX000" };
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({
      kind: "error",
      code: "bundle_quote_unavailable",
    });
  });

  it("returns an error when the full plan disappears after membership", async () => {
    const db = bundleDbFixture(enrolled);
    db.errors.cohort_bundle_price_groups = { message: "boom", code: "XX000" };
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({
      kind: "error",
      code: "bundle_quote_unavailable",
    });
  });

  it("hides the panel when membership cannot be read", async () => {
    const db = bundleDbFixture(enrolled);
    db.errors.academic_sections = { message: "boom", code: "XX000" };
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({ kind: "hidden" });
  });

  it("returns an error when the plan row is missing after membership", async () => {
    const db = bundleDbFixture(enrolled);
    loadBundlePlan.mockResolvedValue(null);
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({
      kind: "error",
      code: "bundle_quote_unavailable",
    });
  });

  it("hides an inactive full plan after membership", async () => {
    const db = bundleDbFixture(enrolled);
    loadBundlePlan.mockResolvedValue(bundlePlanFixture({ isActive: false }));
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({ kind: "hidden" });
  });

  it("returns an error when the current month cannot be read", async () => {
    const db = bundleDbFixture(enrolled);
    const months = await vi.importActual<typeof import("@/lib/billing/bundlePricing/bundleMonths")>(
      "@/lib/billing/bundlePricing/bundleMonths",
    );
    bundleMonthOf.mockImplementation((iso: unknown) =>
      typeof iso === "string" && iso.startsWith("2026-12") ? null : months.bundleMonthOf(String(iso)),
    );
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({
      kind: "error",
      code: "bundle_quote_unavailable",
    });
  });

  it("hides the panel when no month stays open", async () => {
    const db = bundleDbFixture(enrolled);
    vi.setSystemTime(new Date("2027-03-15T15:00:00Z"));
    await expect(loadStudentBundleAgreementSets(db.client, "stu")).resolves.toEqual({ kind: "hidden" });
  });
});
