// REGRESSION CHECK: deleting a group waits for ConfirmActionModal and then refreshes.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBundleGroupEditor } from "@/hooks/useBundleGroupEditor";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

const refresh = vi.fn();
const saveBundleGroupAction = vi.fn();
const deleteBundleGroupAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/[locale]/dashboard/admin/academic/bundlePlanActions", () => ({
  saveBundleGroupAction: (...args: unknown[]) => saveBundleGroupAction(...args),
  deleteBundleGroupAction: (...args: unknown[]) => deleteBundleGroupAction(...args),
}));

describe("useBundleGroupEditor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens a create draft and saves", async () => {
    saveBundleGroupAction.mockResolvedValueOnce({ ok: true, id: "g1" });
    const { result } = renderHook(() => useBundleGroupEditor({ locale: "en", cohortId: "cohort" }));
    act(() => result.current.startCreate());
    expect(result.current.draft?.name).toBe("");
    await act(async () => {
      await result.current.save();
    });
    expect(refresh).toHaveBeenCalled();
    expect(result.current.draft).toBeNull();
  });

  it("deletes after confirm", async () => {
    deleteBundleGroupAction.mockResolvedValueOnce({ ok: true });
    const group = bundlePlanFixture().groups[0]!;
    const { result } = renderHook(() => useBundleGroupEditor({ locale: "en", cohortId: "cohort" }));
    act(() => result.current.setPendingDelete(group));
    await act(async () => {
      await result.current.confirmDelete();
    });
    expect(deleteBundleGroupAction).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it("opens an edit draft from an existing group", () => {
    const group = bundlePlanFixture().groups[0]!;
    const { result } = renderHook(() => useBundleGroupEditor({ locale: "en", cohortId: "cohort" }));
    act(() => result.current.startEdit(group));
    expect(result.current.draft?.id).toBe(group.id);
    expect(result.current.draft?.name).toBe(group.name);
  });

  it("keeps save and delete error codes", async () => {
    saveBundleGroupAction.mockResolvedValueOnce({ ok: false, code: "bundle_tier_invalid" });
    deleteBundleGroupAction.mockResolvedValueOnce({ ok: false, code: "bundle_group_not_found" });
    const group = bundlePlanFixture().groups[0]!;
    const { result } = renderHook(() => useBundleGroupEditor({ locale: "en", cohortId: "cohort" }));
    act(() => result.current.startCreate());
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.error).toBe("bundle_tier_invalid");
    act(() => result.current.setPendingDelete(group));
    await act(async () => {
      await result.current.confirmDelete();
    });
    expect(result.current.error).toBe("bundle_group_not_found");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("drops the addon amount when the group becomes a program", async () => {
    saveBundleGroupAction.mockResolvedValueOnce({ ok: true, id: "g1" });
    const { result } = renderHook(() => useBundleGroupEditor({ locale: "en", cohortId: "cohort" }));
    act(() => result.current.startCreate());
    act(() => result.current.setDraft({ ...result.current.draft!, role: "program", addonAmount: "100" }));
    await act(async () => result.current.save());
    expect(saveBundleGroupAction).toHaveBeenCalledWith(expect.objectContaining({ addonAmount: null }));
  });
});
