/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  countRegistrationInboxFilters,
  mapInboxLeadFields,
} from "@/lib/register/countRegistrationInboxFilters";

describe("countRegistrationInboxFilters", () => {
  it("counts a fee lead and a zero-fee lead in different stages", () => {
    const counts = countRegistrationInboxFilters([
      { status: "new", fee_snapshot: { total: 80 } },
      { status: "contacted", fee_snapshot: { total: 80 } },
      {
        status: "contacted",
        fee_snapshot: { total: 80 },
        enrollment_fee_mail_sent_at: "2026-11-10T00:00:00.000Z",
      },
      { status: "new", fee_snapshot: { total: 80 }, fee_captured: true, accepted_student_id: "stu" },
      { status: "contacted", fee_snapshot: { total: 0 } },
    ]);
    expect(counts).toEqual({
      registered: 1,
      contacted: 1,
      awaiting_payment: 1,
      paid_without_section: 1,
      awaiting_section: 1,
      enrolled_in_section: 0,
    });
  });

  // REGRESSION CHECK: A needs_review bundle lead with total 0 counts as a charging registration.
  it("counts a bundle marker as a fee lead", () => {
    const counts = countRegistrationInboxFilters([
      {
        status: "contacted",
        fee_snapshot: {
          total: 0,
          bundle: { kind: "bundle", status: "needs_review", year: 2027, month: 1, lines: [], classDate: null },
        },
      },
    ]);
    expect(counts.contacted).toBe(1);
    expect(counts.awaiting_section).toBe(0);
  });

  it("counts an enrolled lead on the last arrow", () => {
    const counts = countRegistrationInboxFilters([
      { status: "enrolled", fee_snapshot: { total: 80 }, fee_captured: true },
    ]);
    expect(counts.enrolled_in_section).toBe(1);
    expect(counts.paid_without_section).toBe(0);
  });

  it("maps the mail stamp and a blank receipt path", () => {
    expect(
      mapInboxLeadFields({
        fee_captured: true,
        enrollment_fee_receipt_path: " /r.pdf ",
        enrollment_fee_mail_sent_at: "2026-11-10T00:00:00.000Z",
      }),
    ).toEqual(
      expect.objectContaining({
        feeCaptured: true,
        enrollmentFeeReceiptPath: " /r.pdf ",
        enrollmentFeeMailSentAt: "2026-11-10T00:00:00.000Z",
      }),
    );
    expect(mapInboxLeadFields({ enrollment_fee_receipt_path: "   " }).enrollmentFeeReceiptPath).toBeNull();
  });
});
