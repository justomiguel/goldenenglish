/** @vitest-environment node */
// REGRESSION CHECK: save and remove use the client section key and refuse a stale set.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  removeStudentBundleAgreement,
  saveStudentBundleAgreement,
} from "@/lib/billing/bundlePricing/server/saveStudentBundleAgreement";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

const syncBundleCharges = vi.fn(async () => true);
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: (...args: unknown[]) => syncBundleCharges(...args),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

const enrolled = {
  section_enrollments: [
    { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-15T12:00:00Z" },
  ],
};

describe("saveStudentBundleAgreement", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    syncBundleCharges.mockReset();
    syncBundleCharges.mockResolvedValue(true);
  });
  afterEach(() => vi.useRealTimers());

  it("rejects an invalid amount", async () => {
    const db = bundleDbFixture(enrolled);
    await expect(
      saveStudentBundleAgreement(db.client, {
        studentId: "stu",
        sectionKey: "w1",
        total: "nope",
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_amount_invalid" });
  });

  it("rejects a stale section key", async () => {
    const db = bundleDbFixture(enrolled);
    await expect(
      saveStudentBundleAgreement(db.client, {
        studentId: "stu",
        sectionKey: "w1,w2",
        total: "25000",
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_agreement_stale" });
  });

  it("upserts the agreement for the open set and syncs", async () => {
    const db = bundleDbFixture(enrolled);
    await expect(
      saveStudentBundleAgreement(db.client, {
        studentId: "stu",
        sectionKey: "w1",
        total: "25000",
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: true });
    expect(db.tables.student_bundle_agreements?.[0]).toMatchObject({
      student_id: "stu",
      cohort_id: "cohort",
      section_key: "w1",
      total: 25000,
      agreed_by: "admin",
    });
    expect(syncBundleCharges).toHaveBeenCalledWith(db.client, ["stu"]);
  });

  it("keeps the write and reports a sync failure", async () => {
    const db = bundleDbFixture(enrolled);
    syncBundleCharges.mockResolvedValue(false);
    await expect(
      saveStudentBundleAgreement(db.client, {
        studentId: "stu",
        sectionKey: "w1",
        total: "25000",
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_charges_not_updated" });
    expect(db.tables.student_bundle_agreements?.[0]?.total).toBe(25000);
  });

  it("deletes the open agreement and syncs", async () => {
    const db = bundleDbFixture({
      ...enrolled,
      student_bundle_agreements: [
        { student_id: "stu", cohort_id: "cohort", section_key: "w1", total: 25000 },
      ],
    });
    await expect(
      removeStudentBundleAgreement(db.client, { studentId: "stu", sectionKey: "w1" }),
    ).resolves.toEqual({ ok: true });
    expect(db.tables.student_bundle_agreements).toEqual([]);
    expect(syncBundleCharges).toHaveBeenCalledWith(db.client, ["stu"]);
  });

  it("rejects a stale key on remove", async () => {
    const db = bundleDbFixture(enrolled);
    await expect(
      removeStudentBundleAgreement(db.client, { studentId: "stu", sectionKey: "w1,w2" }),
    ).resolves.toEqual({ ok: false, code: "bundle_agreement_stale" });
  });

  it("keeps the delete and reports a sync failure", async () => {
    const db = bundleDbFixture({
      ...enrolled,
      student_bundle_agreements: [
        { student_id: "stu", cohort_id: "cohort", section_key: "w1", total: 25000 },
      ],
    });
    syncBundleCharges.mockResolvedValue(false);
    await expect(
      removeStudentBundleAgreement(db.client, { studentId: "stu", sectionKey: "w1" }),
    ).resolves.toEqual({ ok: false, code: "bundle_charges_not_updated" });
    expect(db.tables.student_bundle_agreements).toEqual([]);
  });
});
