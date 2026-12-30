// REGRESSION CHECK: section assignment saves group and drop-in together.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBundleSectionAssign } from "@/hooks/useBundleSectionAssign";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

const refresh = vi.fn();
const assignBundleSectionsAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/[locale]/dashboard/admin/academic/bundlePlanActions", () => ({
  assignBundleSectionsAction: (...args: unknown[]) => assignBundleSectionsAction(...args),
}));

describe("useBundleSectionAssign", () => {
  beforeEach(() => vi.clearAllMocks());

  it("patches a row and saves", async () => {
    assignBundleSectionsAction.mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() =>
      useBundleSectionAssign({
        locale: "en",
        cohortId: "cohort",
        sections: bundlePlanFixture().sections,
      }),
    );
    act(() => result.current.patch("w1", { groupId: "formative", dropInEnabled: false }));
    expect(result.current.rows.find((r) => r.sectionId === "w1")?.groupId).toBe("formative");
    await act(async () => {
      await result.current.save();
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("follows refreshed sections after a save", async () => {
    assignBundleSectionsAction.mockResolvedValueOnce({ ok: true });
    const sections = bundlePlanFixture().sections;
    const { result, rerender } = renderHook(
      (props) => useBundleSectionAssign({ locale: "en", cohortId: "cohort", sections: props }),
      { initialProps: sections },
    );
    act(() => result.current.patch("w1", { groupId: "formative" }));
    await act(async () => result.current.save());
    expect(assignBundleSectionsAction).toHaveBeenCalledWith(
      expect.objectContaining({ rows: [expect.objectContaining({ sectionId: "w1" })] }),
    );
    expect(result.current.rows.find((r) => r.sectionId === "w1")?.groupId).toBe("formative");
    rerender(sections.map((s) => ({ ...s, groupId: null })));
    expect(result.current.rows.find((r) => r.sectionId === "w1")?.groupId).toBeNull();
  });
});
