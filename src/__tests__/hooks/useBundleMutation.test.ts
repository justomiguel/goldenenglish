// REGRESSION CHECK: a thrown bundle action clears the busy state and keeps a code.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBundleMutation } from "@/hooks/useBundleMutation";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/logging/clientLog", () => ({ logClientException: vi.fn() }));

describe("useBundleMutation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refreshes after a save and not after a load", async () => {
    const { result } = renderHook(() => useBundleMutation("t"));
    await act(async () => {
      expect(await result.current.load(async () => ({ ok: true as const }))).toEqual({ ok: true });
    });
    expect(refresh).not.toHaveBeenCalled();
    await act(async () => {
      expect(await result.current.save(async () => ({ ok: true }))).toBe(true);
    });
    expect(result.current.saved).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("maps a thrown error to a code", async () => {
    const { result } = renderHook(() => useBundleMutation("t"));
    await act(async () => {
      await result.current.save(() => Promise.reject(new Error("offline")));
    });
    expect(result.current.error).toBe("bundle_save_failed");
    expect(result.current.busy).toBe(false);
    act(() => result.current.reset());
    expect(result.current.error).toBeNull();
  });
});
