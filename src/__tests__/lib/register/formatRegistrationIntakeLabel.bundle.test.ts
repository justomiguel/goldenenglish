import { describe, expect, it } from "vitest";
import { formatRegistrationIntakeLabel } from "@/lib/register/formatRegistrationIntakeLabel";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: a bundle lead that waits for a price is not "ready to enroll".

const labels = dictEn.admin.registrations.intake;
const base = { intakeState: "none" as const, snapshotTotal: 0, locale: "en", labels };

describe("formatRegistrationIntakeLabel for bundle leads", () => {
  it("shows the pending price", () => {
    expect(formatRegistrationIntakeLabel({ ...base, pricePendingLabel: "Price pending" })).toBe("Price pending");
  });
  it("keeps the legacy label", () => {
    expect(formatRegistrationIntakeLabel(base)).toBe(labels.readyToEnrol);
  });
});
