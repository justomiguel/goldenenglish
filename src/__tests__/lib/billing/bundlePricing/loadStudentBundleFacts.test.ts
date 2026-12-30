import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadExistingBundleStudent,
  loadStudentBundleFacts,
} from "@/lib/billing/bundlePricing/server/loadStudentBundleFacts";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: a later quoted month moves billing start. A stored charge wins over the payment row.

describe("loadStudentBundleFacts", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns null when there is no student id", async () => {
    const db = bundleDbFixture();
    await expect(loadExistingBundleStudent(db.client, bundlePlanFixture(), null)).resolves.toBeNull();
  });

  it("ignores payments for extra charges", async () => {
    const row = { student_id: "stu", section_id: "w1", year: 2027, month: 1, status: "approved", superseded_at: null };
    const db = bundleDbFixture({
      payments: [
        { ...row, id: "p1", amount: 5000, payment_kind: "section_extra" },
        { ...row, id: "p2", amount: 30000, payment_kind: "monthly" },
      ],
    });
    const facts = await loadStudentBundleFacts(db.client, bundlePlanFixture(), ["stu"]);
    expect(facts.get("stu")?.fixed).toEqual([{ year: 2027, month: 1, sectionId: "w1", amount: 30000 }]);
  });

  it("groups enrollments, agreements, and fixed payments", async () => {
    const db = bundleDbFixture({
      section_enrollments: [
        { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-15T12:00:00Z" },
        { id: "e2", student_id: "other", section_id: "w2", status: "active", created_at: "2026-12-15T12:00:00Z" },
      ],
      student_bundle_agreements: [{ student_id: "stu", section_key: "w1", total: 20000, cohort_id: "cohort" }],
      payments: [
        {
          id: "p1",
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 1000,
          status: "approved",
          superseded_at: null,
        },
      ],
      registration_bundle_quotes: [
        {
          registration_id: "q1",
          student_id: "stu",
          cohort_id: "cohort",
          kind: "bundle",
          year: 2027,
          month: 2,
          captured_at: "t",
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" }],
        },
        {
          registration_id: "q0",
          student_id: "stu",
          cohort_id: "cohort",
          kind: "bundle",
          year: 2027,
          month: 1,
          captured_at: "t",
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" }],
        },
      ],
      student_bundle_month_charges: [
        {
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 30000,
          state: "priced",
          cohort_id: "cohort",
        },
      ],
    });
    const facts = await loadStudentBundleFacts(db.client, bundlePlanFixture(), ["stu", "empty"]);
    expect(facts.get("stu")?.enrollments).toEqual([{ sectionId: "w1", enrolledOn: "2027-02-01" }]);
    expect(facts.get("stu")?.agreements).toEqual([{ sectionKey: "w1", total: 20000 }]);
    expect(facts.get("stu")?.fixed).toEqual([{ year: 2027, month: 1, sectionId: "w1", amount: 30000 }]);
    expect(facts.get("empty")).toEqual({ enrollments: [], agreements: [], fixed: [] });

    const existing = await loadExistingBundleStudent(db.client, bundlePlanFixture(), "stu");
    expect(existing?.sectionIds).toEqual(["w1"]);
  });

  it("keeps the enrollment day when the quote is not later", async () => {
    const db = bundleDbFixture({
      section_enrollments: [
        { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2027-01-10T12:00:00Z" },
      ],
      payments: [
        {
          id: "p1",
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 0,
          status: "pending",
          superseded_at: null,
        },
      ],
    });
    const facts = await loadStudentBundleFacts(db.client, bundlePlanFixture(), ["stu"]);
    expect(facts.get("stu")?.enrollments[0].enrolledOn).toBe("2027-01-10");
    expect(facts.get("stu")?.fixed[0].amount).toBe(0);
  });
});
