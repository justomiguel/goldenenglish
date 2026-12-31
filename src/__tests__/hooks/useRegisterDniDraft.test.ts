/** @vitest-environment jsdom */
import { describe, expect, it, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRegisterDniDraft } from "@/hooks/useRegisterDniDraft";
import { registerDniDraftKey, writeRegisterDniDraft } from "@/lib/register/registerDniDraft";

describe("useRegisterDniDraft", () => {
  const key = registerDniDraftKey("es", "reserve");

  beforeEach(() => {
    sessionStorage.clear();
  });

  it("restores a saved document on mount", () => {
    writeRegisterDniDraft(key, "12345678");
    const { result } = renderHook(() => useRegisterDniDraft("es", "reserve"));
    expect(result.current.dni).toBe("12345678");
  });

  it("clears the draft", () => {
    writeRegisterDniDraft(key, "12345678");
    const { result } = renderHook(() => useRegisterDniDraft("es", "reserve"));
    act(() => {
      result.current.clearDraft();
    });
    expect(result.current.dni).toBe("");
    expect(sessionStorage.getItem(key)).toBeNull();
  });
});
