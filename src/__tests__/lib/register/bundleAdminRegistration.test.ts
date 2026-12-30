/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import {
  bundleAcceptCode,
  bundleMarkerOnLead,
  finishPaidBundleSections,
  rejectTrialIntoBundleCohort,
  isLegacyBundleRevert,
  revertCapturedBundleIfNeeded,
  settlePaidBundleLead,
} from "@/lib/register/bundleAdminRegistration";

// REGRESSION CHECK: captured bundle reverts call revertBundleCapture. Trial convert rejects the plan cohort.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
vi.mock("@/lib/register/createAcceptedStudentWithOptionalTutor", () => ({
  createAcceptedStudentWithOptionalTutor: async () => ({ ok: true, studentId: "stu" }),
}));
vi.mock("@/lib/email/notifyAdminsRegistrationPlacement", () => ({
  notifyAdminsRegistrationPlacement: vi.fn(async () => undefined),
}));
vi.mock("@/lib/email/registrationIntakeEmails", () => ({
  notifyRegistrationWelcome: vi.fn(async () => undefined),
}));
vi.mock("@/lib/audit", () => ({
  auditIdentityAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/import/bulkImportEnrollment", () => ({
  insertEnrollmentIfMissing: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/i18n/dictionaries", () => ({
  getDictionary: async () => ({
    bundlePricing: { errors: { codes: {}, unknown: "x", codeSuffix: "Code: {code}" } },
    register: { documentInUse: "in use" },
    common: { emptyValue: "—" },
    admin: { registrations: { tutorAccountDefaultFirst: "Tutor", emptyValue: "—" } },
  }),
}));

function snapshot() {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds: ["w1"], today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

describe("bundleAdminRegistration", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("keeps a known bundle code from accept", () => {
    expect(bundleAcceptCode({ ok: false, code: "bundle_not_available" })).toBe("bundle_not_available");
    expect(bundleAcceptCode({ ok: false })).toBe("accept_failed");
  });

  it("reverts a captured bundle quote", async () => {
    const db = bundleDbFixture({
      registrations: [
        { id: "reg", dni: "12345678", status: "enrolled", fee_captured: true, fee_snapshot: snapshot() },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], { captured_at: "2026-12-30T12:00:00Z", student_id: "stu" }),
      ],
    });
    const result = await revertCapturedBundleIfNeeded({
      admin: db.client,
      registrationId: "reg",
      actorId: "admin",
      snapshot: snapshot(),
      feeCaptured: true,
    });
    expect(result).toEqual({ ok: true });
    expect(db.tables.registration_bundle_quotes[0].captured_at).toBeNull();
  });

  it("rejects a trial conversion into the plan cohort", async () => {
    const db = bundleDbFixture();
    await expect(rejectTrialIntoBundleCohort(db.client, ["w1"])).resolves.toBe(true);
    await expect(rejectTrialIntoBundleCohort(db.client, ["other"])).resolves.toBe(false);
  });

  it("reads the marker from the registration when the snapshot is omitted", async () => {
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_snapshot: snapshot() }],
    });
    await expect(bundleMarkerOnLead(db.client, "reg")).resolves.toMatchObject({ kind: "bundle" });
  });

  it("settles a paid bundle lead", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          first_name: "Ana",
          last_name: "Soto",
          email: "ana@example.com",
          birth_date: "2000-01-01",
          preferred_section_id: "w1",
          fee_snapshot: snapshot(),
        },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    await expect(
      settlePaidBundleLead({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        method: "cash",
      }),
    ).resolves.toMatchObject({ ok: true, studentId: "stu" });
    await expect(
      finishPaidBundleSections({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
      }),
    ).resolves.toMatchObject({ ok: true });
  });

  it("keeps a trial conversion when the plan lookup throws", async () => {
    const admin = {
      from: () => {
        throw new Error("down");
      },
    };
    await expect(rejectTrialIntoBundleCohort(admin as never, ["w1"])).resolves.toBe(false);
  });

  it("refuses a drop-in revert", async () => {
    const snap = snapshot();
    snap.bundle = { ...snap.bundle, kind: "drop_in", classDate: "2027-01-11" };
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_captured: true, fee_snapshot: snap }],
    });
    await expect(
      revertCapturedBundleIfNeeded({
        admin: db.client,
        registrationId: "reg",
        actorId: "admin",
        snapshot: snap,
        feeCaptured: true,
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_not_available" });
  });

  it("treats only the legacy marker as a legacy revert", () => {
    expect(isLegacyBundleRevert({ kind: "legacy" })).toBe(true);
    expect(isLegacyBundleRevert({ ok: true })).toBe(false);
  });
});
