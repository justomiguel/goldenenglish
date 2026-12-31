/** @vitest-environment node */
// Subject: event register still shows transfer instructions when bank text is empty.
import { describe, expect, it } from "vitest";
import { eventRegisterPaymentView } from "@/lib/events/eventRegisterPaymentView";

describe("eventRegisterPaymentView", () => {
  it("shows transfer instructions when transfer is selected and bank text is empty", () => {
    const view = eventRegisterPaymentView({
      priceByFlow: false,
      flowPrice: null,
      priceSource: { price: 1000 },
      isLocalResident: true,
      payableAmount: 1000,
      paymentMethods: ["transfer"],
      selectedPaymentMethod: "transfer",
      bankTransferInstructions: null,
    });
    expect(view.showTransferInstructions).toBe(true);
    expect(view.requiresTransferReceipt).toBe(true);
  });
});
