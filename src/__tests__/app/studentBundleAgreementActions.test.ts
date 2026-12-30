/** @vitest-environment node */
// REGRESSION CHECK: save and remove audit and revalidate after the write, including a sync miss.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminBundleClient: vi.fn(),
  saveStudentBundleAgreement: vi.fn(),
  removeStudentBundleAgreement: vi.fn(),
  recordSystemAudit: vi.fn(),
  revalidateStudentBillingPaths: vi.fn(),
  logServerActionException: vi.fn(),
}));

vi.mock("@/lib/billing/bundlePricing/server/adminBundleClient", () => ({
  adminBundleClient: mocks.adminBundleClient,
}));
vi.mock("@/lib/billing/bundlePricing/server/saveStudentBundleAgreement", () => ({
  saveStudentBundleAgreement: mocks.saveStudentBundleAgreement,
  removeStudentBundleAgreement: mocks.removeStudentBundleAgreement,
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({ recordSystemAudit: mocks.recordSystemAudit }));
vi.mock("@/app/[locale]/dashboard/admin/users/[userId]/billing/revalidateStudentBilling", () => ({
  revalidateStudentBillingPaths: mocks.revalidateStudentBillingPaths,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerActionException: mocks.logServerActionException,
}));

import {
  removeStudentBundleAgreementAction,
  saveStudentBundleAgreementAction,
} from "@/app/[locale]/dashboard/admin/users/[userId]/billing/studentBundleAgreementActions";

const STUDENT = "11111111-1111-4111-8111-111111111111";
const saveInput = { locale: "en", studentId: STUDENT, sectionKey: "w1", total: "25000" };

describe("studentBundleAgreementActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.adminBundleClient.mockResolvedValue({ ok: true, admin: { from: vi.fn() }, actorId: "admin" });
    mocks.saveStudentBundleAgreement.mockResolvedValue({ ok: true });
    mocks.removeStudentBundleAgreement.mockResolvedValue({ ok: true });
    mocks.recordSystemAudit.mockResolvedValue(undefined);
  });

  it("maps a missing total to bundle_amount_invalid", async () => {
    await expect(
      saveStudentBundleAgreementAction({ locale: "en", studentId: STUDENT, sectionKey: "w1" }),
    ).resolves.toEqual({ ok: false, code: "bundle_amount_invalid" });
    expect(mocks.adminBundleClient).not.toHaveBeenCalled();
  });

  it("maps a bad student id to bundle_request_invalid", async () => {
    await expect(
      saveStudentBundleAgreementAction({ locale: "en", studentId: "bad", sectionKey: "w1", total: "1" }),
    ).resolves.toEqual({ ok: false, code: "bundle_request_invalid" });
  });

  it("maps a numeric total to bundle_amount_invalid", async () => {
    await expect(
      saveStudentBundleAgreementAction({ locale: "en", studentId: STUDENT, sectionKey: "w1", total: 25000 }),
    ).resolves.toEqual({ ok: false, code: "bundle_amount_invalid" });
  });

  it("saves, audits, and revalidates", async () => {
    await expect(saveStudentBundleAgreementAction(saveInput)).resolves.toEqual({ ok: true });
    expect(mocks.saveStudentBundleAgreement).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ studentId: STUDENT, sectionKey: "w1", total: "25000", actorId: "admin" }),
    );
    expect(mocks.recordSystemAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "bundle_agreement_save", resourceId: STUDENT }),
    );
    expect(mocks.revalidateStudentBillingPaths).toHaveBeenCalledWith("en", STUDENT);
  });

  it("audits and revalidates when charges did not update", async () => {
    mocks.saveStudentBundleAgreement.mockResolvedValue({ ok: false, code: "bundle_charges_not_updated" });
    await expect(saveStudentBundleAgreementAction(saveInput)).resolves.toEqual({
      ok: false,
      code: "bundle_charges_not_updated",
    });
    expect(mocks.recordSystemAudit).toHaveBeenCalled();
    expect(mocks.revalidateStudentBillingPaths).toHaveBeenCalledWith("en", STUDENT);
  });

  it("returns a save failure without audit", async () => {
    mocks.saveStudentBundleAgreement.mockResolvedValue({ ok: false, code: "bundle_agreement_stale" });
    await expect(saveStudentBundleAgreementAction(saveInput)).resolves.toEqual({
      ok: false,
      code: "bundle_agreement_stale",
    });
    expect(mocks.recordSystemAudit).not.toHaveBeenCalled();
  });

  it("removes, audits, and revalidates", async () => {
    await expect(
      removeStudentBundleAgreementAction({ locale: "en", studentId: STUDENT, sectionKey: "w1" }),
    ).resolves.toEqual({ ok: true });
    expect(mocks.recordSystemAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "bundle_agreement_remove" }),
    );
    expect(mocks.revalidateStudentBillingPaths).toHaveBeenCalledWith("en", STUDENT);
  });

  it("returns forbidden from the admin gate", async () => {
    mocks.adminBundleClient.mockResolvedValue({ ok: false, code: "bundle_forbidden" });
    await expect(saveStudentBundleAgreementAction(saveInput)).resolves.toEqual({
      ok: false,
      code: "bundle_forbidden",
    });
  });
});
