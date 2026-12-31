/** @vitest-environment jsdom */
// REGRESSION CHECK: the lookup runs without a button, once per document, and an old answer never fills the form.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const lookupRegistrationStudentAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/[locale]/register/lookupRegistrationStudentAction", () => ({
  lookupRegistrationStudentAction,
}));

import {
  REGISTER_LOOKUP_DELAY_MS,
  useRegisterDocumentLookup,
} from "@/hooks/useRegisterDocumentLookup";

const found = (firstName: string) => ({ ok: true, found: true, firstName, lastName: "Sosa" });

function setup(dni = "") {
  const onMatch = vi.fn();
  const onClear = vi.fn();
  const view = renderHook(
    (props: { dni: string }) => useRegisterDocumentLookup({ dni: props.dni, onMatch, onClear }),
    { initialProps: { dni } },
  );
  return { ...view, onMatch, onClear };
}

async function pause(ms = REGISTER_LOOKUP_DELAY_MS) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useRegisterDocumentLookup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    lookupRegistrationStudentAction.mockReset();
    lookupRegistrationStudentAction.mockResolvedValue({ ok: true, found: false });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends one request after the pause", async () => {
    const { rerender } = setup();
    for (const dni of ["123456", "1234567", "12345678"]) {
      rerender({ dni });
      await pause(100);
    }
    expect(lookupRegistrationStudentAction).not.toHaveBeenCalled();
    await pause();
    expect(lookupRegistrationStudentAction).toHaveBeenCalledTimes(1);
    expect(lookupRegistrationStudentAction).toHaveBeenCalledWith("12345678");
  });

  it("does not search a short document", async () => {
    setup("12345");
    await pause();
    expect(lookupRegistrationStudentAction).not.toHaveBeenCalled();
  });

  it("searches at once on blur and does not repeat the same document", async () => {
    const { result } = setup("12345678");
    await act(async () => {
      await result.current.settle("12.345.678");
    });
    await pause();
    expect(lookupRegistrationStudentAction).toHaveBeenCalledTimes(1);
  });

  it("reports a match and clears it when the document changes", async () => {
    lookupRegistrationStudentAction.mockResolvedValue(found("Lucía"));
    const { result, rerender, onMatch, onClear } = setup("12345678");
    await pause();
    expect(onMatch).toHaveBeenCalledWith(expect.objectContaining({ firstName: "Lucía" }));
    expect(result.current.status).toBe("found");
    rerender({ dni: "1234567" });
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("idle");
  });

  it("ignores the answer for a document that is no longer in the field", async () => {
    let answerFirst: (value: unknown) => void = () => undefined;
    lookupRegistrationStudentAction
      .mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }))
      .mockResolvedValueOnce({ ok: true, found: false });
    const { rerender, onMatch } = setup("11111111");
    await pause();
    rerender({ dni: "22222222" });
    await pause();
    await act(async () => {
      answerFirst(found("Vieja"));
    });
    expect(onMatch).not.toHaveBeenCalled();
  });

  it("keeps the failure code and searches again on the next blur", async () => {
    lookupRegistrationStudentAction.mockResolvedValueOnce({ ok: false, code: "lookup_rate_limited" });
    const { result } = setup("12345678");
    await pause();
    expect(result.current.status).toBe("failed");
    expect(result.current.failureCode).toBe("lookup_rate_limited");
    await act(async () => {
      await result.current.settle("12345678");
    });
    expect(lookupRegistrationStudentAction).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("missing");
  });

  it("turns a network error into lookup_unavailable", async () => {
    lookupRegistrationStudentAction.mockRejectedValueOnce(new Error("offline"));
    const { result } = setup("12345678");
    await pause();
    expect(result.current.failureCode).toBe("lookup_unavailable");
  });
});
