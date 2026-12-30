// REGRESSION CHECK: saving plan settings refreshes the page after success.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBundlePlanSettings } from "@/hooks/useBundlePlanSettings";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

const refresh = vi.fn();
const saveBundlePlanSettingsAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/[locale]/dashboard/admin/academic/bundlePlanActions", () => ({
  saveBundlePlanSettingsAction: (...args: unknown[]) => saveBundlePlanSettingsAction(...args),
}));

describe("useBundlePlanSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("saves and refreshes", async () => {
    saveBundlePlanSettingsAction.mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() =>
      useBundlePlanSettings({ locale: "en", cohortId: "cohort", plan: bundlePlanFixture() }),
    );
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.saved).toBe(true);
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the error code", async () => {
    saveBundlePlanSettingsAction.mockResolvedValueOnce({ ok: false, code: "bundle_amount_invalid" });
    const { result } = renderHook(() =>
      useBundlePlanSettings({ locale: "en", cohortId: "cohort", plan: bundlePlanFixture() }),
    );
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.error).toBe("bundle_amount_invalid");
    expect(refresh).not.toHaveBeenCalled();
  });
});
