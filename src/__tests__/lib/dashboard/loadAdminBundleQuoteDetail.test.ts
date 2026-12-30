/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const findBundleRegistration = vi.fn();
const loadBundleQuote = vi.fn();
const loadBundlePlan = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/findBundleRegistration", () => ({
  findBundleRegistration,
}));
vi.mock("@/lib/billing/bundlePricing/server/bundleQuoteStore", () => ({ loadBundleQuote }));
vi.mock("@/lib/billing/bundlePricing/server/loadBundlePlan", () => ({ loadBundlePlan }));
vi.mock("@/lib/billing/bundlePricing/server/bundleDb", () => ({
  bundleDbFail: vi.fn(() => ({ ok: false, code: "bundle_quote_unavailable" })),
}));

const { loadAdminBundleQuoteDetail } = await import("@/lib/dashboard/loadAdminBundleQuoteDetail");

const quote = {
  registrationId: "reg-1",
  cohortId: "c1",
  kind: "bundle" as const,
  status: "needs_review" as const,
  sectionIds: ["s1"],
  year: 2027,
  month: 1,
  currency: "CLP",
  monthlyTotal: 0,
  amountDue: 0,
  lines: [{ sectionId: "s1", sectionName: "Taller", amount: 0, state: "needs_review" as const }],
  reasons: ["discount_requested" as const],
  notes: "Please review",
  discountRequested: true,
  agreedTotal: null,
  agreedBy: null,
  studentId: null,
  capturedAt: null,
  classDate: null,
};

function admin(): SupabaseClient {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { status: "new", fee_captured: false, fee_snapshot: {} },
            error: null,
          }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

describe("loadAdminBundleQuoteDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findBundleRegistration.mockResolvedValue({ kind: "bundle", status: "needs_review" });
    loadBundleQuote.mockResolvedValue(quote);
    loadBundlePlan.mockResolvedValue({
      sections: [
        { id: "s1", name: "Taller", archived: false },
        { id: "s2", name: "Old", archived: true },
      ],
    });
  });

  // REGRESSION CHECK: A drop-in marker must not open the enrollment quote block.
  it("fails closed when the registration is not a bundle lead", async () => {
    findBundleRegistration.mockResolvedValue({ kind: "drop_in" });
    expect(await loadAdminBundleQuoteDetail(admin(), "reg-1")).toEqual({
      ok: false,
      code: "bundle_quote_missing",
    });
  });

  it("returns the quote, notes, and selectable sections", async () => {
    const result = await loadAdminBundleQuoteDetail(admin(), "reg-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detail.summary.notes).toBe("Please review");
    expect(result.detail.sections).toEqual([{ id: "s1", name: "Taller" }]);
    expect(result.detail.feeCaptured).toBe(false);
  });

  it("falls back to the snapshot when the quote row is missing", async () => {
    loadBundleQuote.mockResolvedValue(null);
    const snapshotAdmin = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                status: "new",
                fee_captured: false,
                fee_snapshot: {
                  bundle: {
                    kind: "bundle",
                    status: "needs_review",
                    year: 2027,
                    month: 1,
                    lines: [{ sectionId: "s1", sectionName: "Taller", amount: 0, state: "needs_review" }],
                    classDate: null,
                  },
                },
              },
              error: null,
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    const result = await loadAdminBundleQuoteDetail(snapshotAdmin, "reg-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detail.summary.status).toBe("needs_review");
  });

  it("fails closed when the registration row is missing", async () => {
    const missing = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    expect(await loadAdminBundleQuoteDetail(missing, "reg-1")).toEqual({
      ok: false,
      code: "bundle_quote_missing",
    });
  });

  it("returns bundle_quote_unavailable when a read throws", async () => {
    loadBundlePlan.mockRejectedValue(new Error("down"));
    expect(await loadAdminBundleQuoteDetail(admin(), "reg-1")).toEqual({
      ok: false,
      code: "bundle_quote_unavailable",
    });
  });

  it("fails closed when neither the quote nor the snapshot has a bundle marker", async () => {
    loadBundleQuote.mockResolvedValue(null);
    expect(await loadAdminBundleQuoteDetail(admin(), "reg-1")).toEqual({
      ok: false,
      code: "bundle_quote_missing",
    });
  });

  it("reads the selection of an unquoted lead and the family claim", async () => {
    loadBundleQuote.mockResolvedValue(null);
    const data = {
      status: "new",
      intake_state: "receipt_pending",
      preferred_section_id: "s1",
      additional_section_ids: ["s3"],
      fee_snapshot: {
        familyClaim: "cash",
        bundle: { kind: "bundle", status: "unquoted", year: 0, month: 0, lines: [], classDate: null },
      },
    };
    const client = {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data, error: null }) }) }) }),
    } as unknown as SupabaseClient;
    const result = await loadAdminBundleQuoteDetail(client, "reg-1");
    expect(result).toMatchObject({
      ok: true,
      detail: { summary: { sectionIds: ["s1", "s3"] }, receiptPending: true, cashClaimed: true },
    });
  });
});
