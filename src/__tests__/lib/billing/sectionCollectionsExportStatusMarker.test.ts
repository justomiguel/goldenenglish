import { describe, expect, it } from "vitest";
import { sectionCollectionsExportStatusMarker } from "@/lib/billing/sectionCollectionsExportStatusMarker";
import type { StudentMonthlyPaymentCell } from "@/types/studentMonthlyPayments";

// REGRESSION CHECK: included and needs-review export with the bundle markers.

const labels = {
  paidMarker: "P",
  pendingMarker: "R",
  rejectedMarker: "X",
  exemptMarker: "E",
  outOfPeriodMarker: "-",
  noPlanMarker: "—",
  overdueMarker: "O",
  upcomingMarker: "U",
  includedMarker: "INC",
  pendingPriceMarker: "REV",
};

function cell(status: StudentMonthlyPaymentCell["status"], month = 5): StudentMonthlyPaymentCell {
  return {
    month,
    year: 2026,
    status,
    expectedAmount: 100,
    fullMonthExpectedAmount: 100,
    currency: "USD",
    proration: null,
    recordedAmount: null,
    paymentId: null,
    receiptSignedUrl: null,
    isCurrent: false,
  };
}

describe("sectionCollectionsExportStatusMarker", () => {
  it("uses the bundle markers for included and needs-review", () => {
    expect(sectionCollectionsExportStatusMarker(cell("included"), 2026 * 12 + 6, labels)).toBe("INC");
    expect(sectionCollectionsExportStatusMarker(cell("needs-review"), 2026 * 12 + 6, labels)).toBe("REV");
  });

  it("keeps the existing markers and empty defaults", () => {
    expect(sectionCollectionsExportStatusMarker(cell("approved"), 2026 * 12 + 6, labels)).toBe("P");
    expect(sectionCollectionsExportStatusMarker(cell("pending"), 2026 * 12 + 6, labels)).toBe("R");
    expect(sectionCollectionsExportStatusMarker(cell("rejected"), 2026 * 12 + 6, labels)).toBe("X");
    expect(sectionCollectionsExportStatusMarker(cell("exempt"), 2026 * 12 + 6, labels)).toBe("E");
    expect(sectionCollectionsExportStatusMarker(cell("out-of-period"), 2026 * 12 + 6, labels)).toBe("-");
    expect(sectionCollectionsExportStatusMarker(cell("no-plan"), 2026 * 12 + 6, labels)).toBe("—");
    expect(sectionCollectionsExportStatusMarker(cell("due", 4), 2026 * 12 + 6, labels)).toBe("O");
    expect(sectionCollectionsExportStatusMarker(cell("due", 8), 2026 * 12 + 6, labels)).toBe("U");
    expect(
      sectionCollectionsExportStatusMarker(cell("included"), 2026 * 12 + 6, {
        ...labels,
        includedMarker: undefined,
      }),
    ).toBe("");
    expect(
      sectionCollectionsExportStatusMarker(cell("needs-review"), 2026 * 12 + 6, {
        ...labels,
        pendingPriceMarker: undefined,
      }),
    ).toBe("");
    expect(
      sectionCollectionsExportStatusMarker(
        { ...cell("due"), status: "unknown" as StudentMonthlyPaymentCell["status"] },
        2026 * 12 + 6,
        labels,
      ),
    ).toBe("");
  });
});
