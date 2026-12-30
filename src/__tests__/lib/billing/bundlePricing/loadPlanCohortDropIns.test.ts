// REGRESSION CHECK: the attendance drop-in block stays hidden without a plan or bookings.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadPlanCohortDropIns } from "@/lib/billing/bundlePricing/server/loadPlanCohortDropIns";

const m = vi.hoisted(() => ({ ref: vi.fn(), rows: vi.fn(), client: vi.fn(), log: vi.fn() }));
vi.mock("@/lib/billing/bundlePricing/server/loadBundlePlan", () => ({ loadBundlePlanRef: m.ref }));
vi.mock("@/lib/billing/bundlePricing/server/loadSectionDropInBookings", () => ({
  loadSectionDropInBookings: m.rows,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: m.client }));
vi.mock("@/lib/logging/serverActionLog", () => ({ logSupabaseClientError: m.log, logServerWarn: vi.fn() }));

describe("loadPlanCohortDropIns", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.client.mockResolvedValue({});
    m.ref.mockResolvedValue({ id: "plan", cohortId: "cohort", isActive: true });
  });

  it("returns bookings from the first shown date", async () => {
    m.rows.mockResolvedValue([{ id: "b1" }]);
    await expect(loadPlanCohortDropIns("s1", ["2020-01-06"])).resolves.toEqual([{ id: "b1" }]);
    expect(m.rows).toHaveBeenCalledWith({}, "cohort", "s1", "2020-01-06");
  });

  it("returns null without bookings, a plan, or a client", async () => {
    m.rows.mockResolvedValue([]);
    await expect(loadPlanCohortDropIns("s1", undefined)).resolves.toBeNull();
    m.ref.mockResolvedValue(null);
    await expect(loadPlanCohortDropIns("s1", undefined)).resolves.toBeNull();
    m.client.mockRejectedValue(new Error("missing"));
    await expect(loadPlanCohortDropIns("s1", undefined)).resolves.toBeNull();
    expect(m.log).not.toHaveBeenCalled();
  });

  it("logs a read error", async () => {
    m.rows.mockRejectedValue(new Error("boom"));
    await expect(loadPlanCohortDropIns("s1", undefined)).resolves.toBeNull();
    expect(m.log).toHaveBeenCalled();
  });
});
