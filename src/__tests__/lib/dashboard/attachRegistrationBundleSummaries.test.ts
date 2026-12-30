/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminRegistrationRow } from "@/types/adminRegistration";
import type { SupabaseClient } from "@supabase/supabase-js";

const registrationBundlePlanExists = vi.fn();
const chunkedIn = vi.fn();

vi.mock("@/lib/dashboard/registrationBundlePlanExists", () => ({
  registrationBundlePlanExists,
}));
vi.mock("@/lib/supabase/chunkedIn", () => ({ chunkedIn }));

const { attachRegistrationBundleSummaries } = await import(
  "@/lib/dashboard/attachRegistrationBundleSummaries"
);

const snapshot = {
  total: 0,
  bundle: {
    kind: "bundle",
    status: "needs_review",
    year: 2027,
    month: 1,
    lines: [{ sectionId: "s1", sectionName: "Taller", amount: 0, state: "needs_review" }],
    classDate: null,
  },
};

const row = {
  id: "reg-1",
  feeSnapshot: snapshot,
  snapshotCurrency: "CLP",
} as AdminRegistrationRow;

const quoteRow = {
  registration_id: "reg-1",
  cohort_id: "c1",
  kind: "bundle",
  status: "priced",
  section_ids: ["s1"],
  year: 2027,
  month: 1,
  currency: "CLP",
  monthly_total: 80000,
  amount_due: 80000,
  lines: [{ sectionId: "s1", sectionName: "Taller", amount: 80000, state: "priced" }],
  reasons: [],
  notes: "Staff note",
  discount_requested: false,
  agreed_total: 80000,
  agreed_by: "admin-1",
  student_id: null,
  captured_at: null,
  class_date: null,
};

describe("attachRegistrationBundleSummaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registrationBundlePlanExists.mockResolvedValue(false);
    chunkedIn.mockResolvedValue([]);
  });

  // REGRESSION CHECK: A needs_review snapshot must attach even when the quote table is missing.
  it("attaches a snapshot summary when no plan row is found", async () => {
    const client = { from: vi.fn() } as unknown as SupabaseClient;
    const [out] = await attachRegistrationBundleSummaries(client, [row]);
    expect(out?.bundleSummary?.status).toBe("needs_review");
    expect(out?.bundleSummary?.sectionIds).toEqual(["s1"]);
    expect(chunkedIn).not.toHaveBeenCalled();
  });

  it("leaves a row without a bundle marker unchanged", async () => {
    const client = { from: vi.fn() } as unknown as SupabaseClient;
    const plain = { id: "reg-2", feeSnapshot: { total: 80 } } as AdminRegistrationRow;
    const [out] = await attachRegistrationBundleSummaries(client, [plain]);
    expect(out?.bundleSummary).toBeUndefined();
  });

  it("enriches a snapshot from the quote row when a plan is active", async () => {
    registrationBundlePlanExists.mockResolvedValue(true);
    chunkedIn.mockResolvedValue([quoteRow]);
    const client = { from: vi.fn() } as unknown as SupabaseClient;
    const [out] = await attachRegistrationBundleSummaries(client, [row]);
    expect(out?.bundleSummary?.status).toBe("priced");
    expect(out?.bundleSummary?.monthlyTotal).toBe(80000);
    expect(out?.bundleSummary?.notes).toBe("Staff note");
  });

  it("keeps the snapshot when the quote fetch fails", async () => {
    registrationBundlePlanExists.mockResolvedValue(true);
    chunkedIn.mockRejectedValue(new Error("missing"));
    const client = { from: vi.fn() } as unknown as SupabaseClient;
    const [out] = await attachRegistrationBundleSummaries(client, [row]);
    expect(out?.bundleSummary?.status).toBe("needs_review");
  });

  it("skips the quote fetch when no row has a bundle summary", async () => {
    registrationBundlePlanExists.mockResolvedValue(true);
    const client = { from: vi.fn() } as unknown as SupabaseClient;
    const plain = { id: "reg-2", feeSnapshot: { total: 80 } } as AdminRegistrationRow;
    const [out] = await attachRegistrationBundleSummaries(client, [plain]);
    expect(out?.bundleSummary).toBeUndefined();
    expect(chunkedIn).not.toHaveBeenCalled();
  });

  it("ignores a drop-in quote row", async () => {
    registrationBundlePlanExists.mockResolvedValue(true);
    chunkedIn.mockResolvedValue([{ ...quoteRow, kind: "drop_in" }]);
    const client = { from: vi.fn() } as unknown as SupabaseClient;
    const [out] = await attachRegistrationBundleSummaries(client, [row]);
    expect(out?.bundleSummary?.status).toBe("needs_review");
  });
});
