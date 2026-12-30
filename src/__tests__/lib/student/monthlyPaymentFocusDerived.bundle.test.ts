import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { deriveMonthlyPaymentFocusState } from "@/lib/student/monthlyPaymentFocusDerived";

// REGRESSION CHECK: a bundle month never borrows the price of another month.

const section = bundleRowFixture("a", [[1, "priced"], [2, "needs_review"]], [1]);
const derive = (i: number) =>
  deriveMonthlyPaymentFocusState({
    cell: section.cells[i], section, receiptExpectedUsesFullMonth: true,
    enabledOnlineGateways: [], hasStartFlowAction: false, hasStartMercadoPagoAction: false,
  });

describe("deriveMonthlyPaymentFocusState with bundle months", () => {
  it("shows the recorded amount", () => {
    expect(derive(0)).toMatchObject({ expected: 100, recordedDisplayAmount: 100 });
  });

  it("locks months without a price", () => {
    expect(derive(1)).toMatchObject({ expected: null, recordedDisplayAmount: null, isLocked: true, canUpload: false });
    expect(derive(5).expected).toBeNull();
  });
});
