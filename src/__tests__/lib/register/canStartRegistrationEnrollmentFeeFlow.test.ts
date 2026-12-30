/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { canStartRegistrationEnrollmentFeeFlow } from "@/lib/register/canStartRegistrationEnrollmentFeeFlow";

const SEC = "11111111-1111-4111-8111-111111111111";

function row(
  overrides: Partial<Parameters<typeof canStartRegistrationEnrollmentFeeFlow>[0]> = {},
) {
  return {
    status: "new",
    preferred_section_id: SEC,
    additionalSectionIds: [],
    requestedSectionFull: false,
    feeCaptured: false,
    chargesEnrollmentFee: true,
    snapshotTotal: 80,
    intakeState: "none" as const,
    ...overrides,
  };
}

describe("canStartRegistrationEnrollmentFeeFlow", () => {
  it("is true for an actionable lead with a matrícula to collect and open seats", () => {
    expect(canStartRegistrationEnrollmentFeeFlow(row())).toBe(true);
    expect(canStartRegistrationEnrollmentFeeFlow(row({ status: "contacted" }))).toBe(true);
  });

  it("is false when no matrícula is due so the admin just accepts", () => {
    expect(
      canStartRegistrationEnrollmentFeeFlow(
        row({ chargesEnrollmentFee: false, snapshotTotal: 0 }),
      ),
    ).toBe(false);
  });

  it("is true from a leftover snapshot or a live section fee", () => {
    expect(
      canStartRegistrationEnrollmentFeeFlow(
        row({ chargesEnrollmentFee: false, snapshotTotal: 80 }),
      ),
    ).toBe(true);
    expect(
      canStartRegistrationEnrollmentFeeFlow(
        row({ chargesEnrollmentFee: true, snapshotTotal: 0 }),
      ),
    ).toBe(true);
  });

  it("is false when a requested section is full so the admin must relocate first", () => {
    expect(canStartRegistrationEnrollmentFeeFlow(row({ requestedSectionFull: true }))).toBe(
      false,
    );
  });

  it("stays available while the fee is unpaid, and is false without a fee or after capture", () => {
    expect(
      canStartRegistrationEnrollmentFeeFlow(
        row({ preferred_section_id: null, chargesEnrollmentFee: false, snapshotTotal: 0 }),
      ),
    ).toBe(false);
    expect(
      canStartRegistrationEnrollmentFeeFlow(
        row({
          preferred_section_id: null,
          chargesEnrollmentFee: true,
          snapshotTotal: 0,
          intakeState: "needs_section",
        }),
      ),
    ).toBe(true);
    expect(canStartRegistrationEnrollmentFeeFlow(row({ feeCaptured: true }))).toBe(false);
    expect(
      canStartRegistrationEnrollmentFeeFlow(row({ intakeState: "awaiting_fee" })),
    ).toBe(true);
    expect(
      canStartRegistrationEnrollmentFeeFlow(row({ intakeState: "section_full" })),
    ).toBe(false);
    expect(
      canStartRegistrationEnrollmentFeeFlow(row({ intakeState: "offer_pending" })),
    ).toBe(false);
    expect(canStartRegistrationEnrollmentFeeFlow(row({ status: "enrolled" }))).toBe(false);
  });

  it("is false for a trial lead so the row shows the join-pay action instead", () => {
    expect(canStartRegistrationEnrollmentFeeFlow(row({ intent: "trial" }))).toBe(false);
  });

  // REGRESSION CHECK: Bundle and drop-in leads must not start the legacy fee flow.
  it("is false for a bundle lead and a drop-in booking", () => {
    expect(
      canStartRegistrationEnrollmentFeeFlow(
        row({
          bundleSummary: {
            kind: "bundle",
            status: "priced",
            monthlyTotal: 80,
            amountDue: 80,
            currency: "CLP",
            reasons: [],
            notes: null,
            sectionIds: [SEC],
            lines: [],
            agreedTotal: null,
            capturedAt: null,
            year: 2027,
            month: 1,
          },
        }),
      ),
    ).toBe(false);
    expect(canStartRegistrationEnrollmentFeeFlow(row({ intent: "drop_in" }))).toBe(false);
  });
});

