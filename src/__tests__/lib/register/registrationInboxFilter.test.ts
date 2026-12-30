/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  applyRegistrationFunnelFilter,
  parseRegistrationInboxFilter,
} from "@/lib/register/registrationInboxFilter";

function capture() {
  const calls: string[] = [];
  const query = {
    eq(column: string, value: string | boolean) {
      calls.push(`eq ${column} ${String(value)}`);
      return query;
    },
    neq(column: string, value: string) {
      calls.push(`neq ${column} ${value}`);
      return query;
    },
    or(filters: string) {
      calls.push(`or ${filters}`);
      return query;
    },
  };
  return { query, calls };
}

describe("parseRegistrationInboxFilter", () => {
  it("defaults to the first funnel stage", () => {
    expect(parseRegistrationInboxFilter(undefined)).toBe("registered");
    expect(parseRegistrationInboxFilter("nope")).toBe("registered");
    expect(parseRegistrationInboxFilter("urgent")).toBe("registered");
  });

  it("keeps contacted from the legacy status query", () => {
    expect(parseRegistrationInboxFilter(undefined, "contacted")).toBe("contacted");
  });
});

describe("applyRegistrationFunnelFilter", () => {
  it("keeps a new lead in Inscriptos until the matrícula mail is sent", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "registered", []);
    expect(calls.join("\n")).toContain("eq status new");
    expect(calls.join("\n")).toContain("enrollment_fee_mail_sent_at.is.null");
    expect(calls.join("\n")).not.toContain("accepted_student_id");
    expect(calls.join("\n")).not.toContain("offer_pending");
  });

  it("puts a contacted fee lead in Inscriptos contactados before the mail", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "contacted", ["sec-1"]);
    expect(calls.join("\n")).toContain("eq status contacted");
    expect(calls.join("\n")).toContain("preferred_section_id.in.(sec-1)");
  });

  it("includes a section-less lead when the open cohort charges matrícula", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "contacted", [], 55000);
    const text = calls.join("\n");
    expect(text).toContain("eq status contacted");
    expect(text).toContain("preferred_section_id.is.null");
    expect(text).toContain("additional_section_ids.eq.{}");
  });

  it("keeps a section-less cohort-fee lead out of waiting for a section", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "awaiting_section", [], 55000);
    const text = calls.join("\n");
    expect(text).toContain("eq status contacted");
    expect(text).toContain("preferred_section_id.not.is.null");
    expect(text).toContain("additional_section_ids.neq.{}");
  });

  it("keeps a zero-fee lead out of the payment stage", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "awaiting_section", []);
    const text = calls.join("\n");
    expect(text).toContain("eq status contacted");
    expect(text).not.toContain("accepted_student_id");
    expect(text).not.toContain("fee_snapshot->>total.gt.0");
  });

  it("keeps the paid stage on a captured fee only", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "paid_without_section", ["sec-1"]);
    expect(calls.join("\n")).toContain("eq fee_captured true");
    expect(calls.join("\n")).not.toContain("needs_section");
  });

  it("reads enrolled leads for the last arrow without the waiting-section filter", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "enrolled_in_section", ["sec-1"]);
    const text = calls.join("\n");
    expect(text).toContain("eq status enrolled");
    expect(text).not.toContain("fee_snapshot");
    expect(text).not.toContain("or ");
  });

  // REGRESSION CHECK: A bundle marker with total 0 must count as a charging lead.
  it("treats a bundle marker as a fee lead when a plan is active", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "contacted", [], 0, true);
    expect(calls.join("\n")).toContain("fee_snapshot->bundle->>kind.eq.bundle");
  });

  it("keeps a bundle lead out of waiting for a section when a plan is active", () => {
    const { query, calls } = capture();
    applyRegistrationFunnelFilter(query, "awaiting_section", [], 0, true);
    expect(calls.join("\n")).toContain("fee_snapshot->bundle.is.null");
  });
});
