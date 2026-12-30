/** @vitest-environment node */
// REGRESSION CHECK: the panel hides missing plans and shows a code after a cohort load failure.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadStudentBundleAgreementPanel } from "@/lib/billing/bundlePricing/server/loadStudentBundleAgreementPanel";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

const optionalBundleClient = vi.fn();
vi.mock("@/lib/billing/bundlePricing/server/optionalBundleClient", () => ({
  optionalBundleClient: () => optionalBundleClient(),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

const enrolled = {
  section_enrollments: [
    { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-15T12:00:00Z" },
  ],
  student_bundle_month_charges: [
    {
      student_id: "stu",
      section_id: "w1",
      year: 2027,
      month: 1,
      amount: 10000,
      state: "priced",
      currency: "CLP",
      cohort_id: "cohort",
    },
  ],
};

describe("loadStudentBundleAgreementPanel", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    optionalBundleClient.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("hides the panel when there is no client or no plan", async () => {
    optionalBundleClient.mockResolvedValue(null);
    await expect(loadStudentBundleAgreementPanel("stu")).resolves.toEqual({ kind: "hidden" });
    await expect(loadStudentBundleAgreementPanel("stu", fakeBundleDb().client)).resolves.toEqual({
      kind: "hidden",
    });
  });

  it("hides the panel when the student has no enrollment", async () => {
    const db = bundleDbFixture();
    await expect(loadStudentBundleAgreementPanel("stu", db.client)).resolves.toEqual({ kind: "hidden" });
  });

  it("returns one form set with stored lines", async () => {
    const db = bundleDbFixture(enrolled);
    const loaded = await loadStudentBundleAgreementPanel("stu", db.client);
    expect(loaded.kind).toBe("ready");
    if (loaded.kind !== "ready") return;
    expect(loaded.data.sets).toHaveLength(1);
    expect(loaded.data.sets[0]?.sectionKey).toBe("w1");
    expect(loaded.data.sets[0]?.storedTotal).toBe(10000);
    expect(loaded.data.sets[0]?.total).toBe(30000);
  });

  it("returns a visible error after a load failure in the plan cohort", async () => {
    const db = bundleDbFixture(enrolled);
    db.errors.student_bundle_agreements = { message: "boom", code: "XX000" };
    await expect(loadStudentBundleAgreementPanel("stu", db.client)).resolves.toEqual({
      kind: "error",
      code: "bundle_quote_unavailable",
    });
  });
});
