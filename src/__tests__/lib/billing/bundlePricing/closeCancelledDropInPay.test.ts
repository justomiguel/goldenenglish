// REGRESSION CHECK: cancelling an unpaid booking replaces the pay token. The column is NOT NULL.
import { describe, expect, it } from "vitest";
import { closeCancelledDropInPay } from "@/lib/billing/bundlePricing/server/closeCancelledDropInPay";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

describe("closeCancelledDropInPay", () => {
  it("replaces the token and leaves the payment stage", async () => {
    const db = fakeBundleDb({
      registrations: [
        { id: "reg", pay_token: "tok", intake_state: "awaiting_fee", fee_captured: false, enrollment_fee_mail_sent_at: "x" },
      ],
    });
    await closeCancelledDropInPay(db.client, "reg");
    expect(db.tables.registrations[0]).toMatchObject({ intake_state: "none", enrollment_fee_mail_sent_at: null });
    expect(db.tables.registrations[0]?.pay_token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("leaves a captured registration unchanged", async () => {
    const db = fakeBundleDb({
      registrations: [{ id: "reg", pay_token: "tok", fee_captured: true }],
    });
    await closeCancelledDropInPay(db.client, "reg");
    expect(db.tables.registrations[0]?.pay_token).toBe("tok");
  });
});
