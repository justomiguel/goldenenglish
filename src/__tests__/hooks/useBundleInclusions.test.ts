// REGRESSION CHECK: inclusion edits stay on the selected section.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBundleInclusions } from "@/hooks/useBundleInclusions";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

const refresh = vi.fn();
const saveBundleInclusionsAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/[locale]/dashboard/admin/academic/bundlePlanActions", () => ({
  saveBundleInclusionsAction: (...args: unknown[]) => saveBundleInclusionsAction(...args),
}));

describe("useBundleInclusions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("toggles an inclusion and saves", async () => {
    saveBundleInclusionsAction.mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() =>
      useBundleInclusions({
        locale: "en",
        cohortId: "cohort",
        sections: bundlePlanFixture().sections,
      }),
    );
    act(() => result.current.selectSection("t1"));
    expect(result.current.includedIds).toEqual(["w4"]);
    act(() => result.current.toggle("w5"));
    expect(result.current.includedIds).toContain("w5");
    await act(async () => {
      await result.current.save();
    });
    expect(refresh).toHaveBeenCalled();
  });
});
