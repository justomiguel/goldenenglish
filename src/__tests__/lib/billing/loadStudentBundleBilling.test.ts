import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_BUNDLE_CHARGES, indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { loadStudentBundleBilling } from "@/lib/billing/loadStudentBundleBilling";

// REGRESSION CHECK: a bundle section that starts next year reads the payments of that year.

const m = vi.hoisted(() => ({ charges: vi.fn(), payments: vi.fn() }));
vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({ loadBundleCharges: m.charges }));
vi.mock("@/lib/billing/loadStudentYearSectionPaymentsMap", () => ({
  loadStudentYearSectionPaymentsMap: m.payments,
}));

const pay = (id: string, sectionId: string, year: number) => ({
  id, sectionId, year, month: 1, amount: 10, status: "approved" as const, receiptSignedUrl: null,
});
const legacy = [{ id: "p", sectionId: "old", effectiveFromYear: 2026, effectiveFromMonth: 1, monthlyFee: 5, currency: "CLP", archivedAt: null }];
const run = () =>
  loadStudentBundleBilling({} as never, {
    studentId: "s",
    sectionIds: ["old", "now", "next"],
    todayYear: 2026,
    payments: new Map([["old", [pay("a", "old", 2026)]]]),
  });
const charge = (sectionId: string, year: number) => ({
  studentId: "s", sectionId, year, month: 1, amount: 10, state: "priced" as const, currency: "CLP",
});

describe("loadStudentBundleBilling", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps legacy rows untouched", async () => {
    m.charges.mockResolvedValue(EMPTY_BUNDLE_CHARGES);
    const row = await run();
    expect(row("old", legacy)).toEqual({ plans: legacy, payments: [pay("a", "old", 2026)] });
    expect(row("now", [])).toEqual({ plans: [], payments: [] });
    expect(m.payments).not.toHaveBeenCalled();
  });

  it("moves only the later bundle section to its year", async () => {
    m.charges.mockResolvedValue(indexBundleCharges(["now", "next"], "CLP", [charge("now", 2026), charge("next", 2027)]));
    m.payments.mockResolvedValue(new Map([["next", [pay("b", "next", 2027)]]]));
    const row = await run();
    expect(m.payments).toHaveBeenCalledWith({}, "s", ["next"], 2027);
    expect(row("next", legacy)).toMatchObject({ viewYear: 2027, payments: [{ id: "b" }] });
    expect(row("now", legacy)).not.toHaveProperty("viewYear");
    expect(row("now", legacy).plans[0].bundleState).toBe("priced");
  });
});
