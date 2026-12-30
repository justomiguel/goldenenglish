/** @vitest-environment jsdom */
// REGRESSION CHECK: the block hides outside the plan and shows a load error in the plan cohort.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dictEn } from "@/test/dictEn";

const mocks = vi.hoisted(() => ({
  assertAdmin: vi.fn(),
  loadStudentBundleAgreementPanel: vi.fn(),
  logServerException: vi.fn(),
}));

vi.mock("@/lib/dashboard/assertAdmin", () => ({ assertAdmin: mocks.assertAdmin }));
vi.mock("@/lib/billing/bundlePricing/server/loadStudentBundleAgreementPanel", () => ({
  loadStudentBundleAgreementPanel: mocks.loadStudentBundleAgreementPanel,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerException: mocks.logServerException }));
vi.mock("@/lib/i18n/dictionaries", () => ({
  getDictionary: async () => dictEn,
}));
vi.mock("@/components/dashboard/StudentBundleAgreementPanel", () => ({
  StudentBundleAgreementPanel: () => <div>panel</div>,
}));

import { StudentBundleAgreementBlock } from "@/components/dashboard/StudentBundleAgreementBlock";

describe("StudentBundleAgreementBlock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAdmin.mockResolvedValue({ user: { id: "admin" } });
  });

  it("returns null when the panel is hidden", async () => {
    mocks.loadStudentBundleAgreementPanel.mockResolvedValue({ kind: "hidden" });
    await expect(StudentBundleAgreementBlock({ locale: "en", studentId: "stu" })).resolves.toBeNull();
  });

  it("returns null and logs when the admin check fails", async () => {
    mocks.assertAdmin.mockRejectedValue(new Error("forbidden"));
    await expect(StudentBundleAgreementBlock({ locale: "en", studentId: "stu" })).resolves.toBeNull();
    expect(mocks.logServerException).toHaveBeenCalled();
  });

  it("shows a load error with the failure code", async () => {
    mocks.loadStudentBundleAgreementPanel.mockResolvedValue({
      kind: "error",
      code: "bundle_quote_unavailable",
    });
    const node = await StudentBundleAgreementBlock({ locale: "en", studentId: "stu" });
    render(node);
    expect(screen.getByRole("alert")).toHaveTextContent("bundle_quote_unavailable");
    expect(screen.getByRole("alert")).toHaveTextContent(
      dictEn.bundlePricing.errors.codes.bundle_quote_unavailable,
    );
  });

  it("returns the panel when sets are ready", async () => {
    mocks.loadStudentBundleAgreementPanel.mockResolvedValue({
      kind: "ready",
      data: { currency: "CLP", sets: [] },
    });
    const node = await StudentBundleAgreementBlock({ locale: "en", studentId: "stu" });
    render(node);
    expect(screen.getByText("panel")).toBeInTheDocument();
  });
});
