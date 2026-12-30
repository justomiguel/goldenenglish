// REGRESSION CHECK: a sync miss still refreshes because the agreement write already happened.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useStudentBundleAgreement } from "@/hooks/useStudentBundleAgreement";
import type { StudentBundleAgreementSetView } from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";

const refresh = vi.fn();
const saveStudentBundleAgreementAction = vi.fn();
const removeStudentBundleAgreementAction = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/logging/clientLog", () => ({ logClientException: vi.fn() }));
vi.mock("@/app/[locale]/dashboard/admin/users/[userId]/billing/studentBundleAgreementActions", () => ({
  saveStudentBundleAgreementAction: (...args: unknown[]) => saveStudentBundleAgreementAction(...args),
  removeStudentBundleAgreementAction: (...args: unknown[]) => removeStudentBundleAgreementAction(...args),
}));

const sets: StudentBundleAgreementSetView[] = [
  {
    sectionKey: "w1",
    months: [{ year: 2027, month: 1 }],
    currency: "CLP",
    status: "priced",
    total: 30000,
    storedTotal: 30000,
    reasons: [],
    agreedTotal: null,
    lines: [{ sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" }],
  },
];

describe("useStudentBundleAgreement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saveStudentBundleAgreementAction.mockResolvedValue({ ok: true });
    removeStudentBundleAgreementAction.mockResolvedValue({ ok: true });
  });

  it("saves the raw draft and refreshes", async () => {
    const { result } = renderHook(() =>
      useStudentBundleAgreement({ locale: "en", studentId: "stu", sets }),
    );
    act(() => result.current.setDraft("w1", "25000"));
    await act(async () => {
      await result.current.save("w1");
    });
    expect(saveStudentBundleAgreementAction).toHaveBeenCalledWith({
      locale: "en",
      studentId: "stu",
      sectionKey: "w1",
      total: "25000",
    });
    expect(result.current.saved).toBe(true);
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the error code", async () => {
    saveStudentBundleAgreementAction.mockResolvedValue({ ok: false, code: "bundle_amount_invalid" });
    const { result } = renderHook(() =>
      useStudentBundleAgreement({ locale: "en", studentId: "stu", sets }),
    );
    await act(async () => {
      await result.current.save("w1");
    });
    expect(result.current.error).toBe("bundle_amount_invalid");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshes after a sync miss", async () => {
    saveStudentBundleAgreementAction.mockResolvedValue({
      ok: false,
      code: "bundle_charges_not_updated",
    });
    const { result } = renderHook(() =>
      useStudentBundleAgreement({ locale: "en", studentId: "stu", sets }),
    );
    await act(async () => {
      await result.current.save("w1");
    });
    expect(result.current.notice).toBe("bundle_charges_not_updated");
    expect(refresh).toHaveBeenCalled();
  });

  it("removes after confirm state is set", async () => {
    const { result } = renderHook(() =>
      useStudentBundleAgreement({ locale: "en", studentId: "stu", sets }),
    );
    act(() => result.current.setConfirmKey("w1"));
    await act(async () => {
      await result.current.remove("w1");
    });
    expect(removeStudentBundleAgreementAction).toHaveBeenCalledWith({
      locale: "en",
      studentId: "stu",
      sectionKey: "w1",
    });
    expect(result.current.confirmKey).toBeNull();
  });
});
