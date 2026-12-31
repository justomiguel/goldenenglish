/** @vitest-environment jsdom */
// REGRESSION CHECK: a priced bundle submit navigates to payPath. A review submit shows its message in the success dialog.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dictEn } from "@/test/dictEn";

const submitPublicRegistration = vi.hoisted(() => vi.fn());
vi.mock("@/app/[locale]/register/actions", () => ({ submitPublicRegistration }));
vi.mock("@/app/[locale]/i/actions", () => ({ submitSectionLinkRegistration: vi.fn() }));
vi.mock("@/app/[locale]/register/lookupRegistrationStudentAction", () => ({
  lookupRegistrationStudentAction: vi.fn(),
}));

import { submitRegistrationForm } from "@/components/register/registerFormHandlers";

function formEvent() {
  const form = document.createElement("form");
  const birth = document.createElement("input");
  birth.name = "birth_date";
  birth.value = "2000-06-15";
  form.appendChild(birth);
  return { preventDefault: vi.fn(), currentTarget: form } as unknown as Parameters<typeof submitRegistrationForm>[0];
}

describe("submitRegistrationForm bundle success", () => {
  const setBusy = vi.fn();
  const setMsg = vi.fn();
  const setMsgTone = vi.fn();
  const resetOutcome = vi.fn();
  const setSuccessOpen = vi.fn();
  const navigate = vi.fn();
  const setSuccessMessage = vi.fn();
  const settleLookup = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    settleLookup.mockResolvedValue(undefined);
  });

  const base = {
    dict: dictEn.register,
    locale: "es",
    extrasPack: null,
    intent: "reserve" as const,
    settleLookup,
    setBusy,
    setMsg,
    setMsgTone,
    resetOutcome,
    setSuccessOpen,
    navigate,
    setSuccessMessage,
  };

  it("waits for the document lookup and sends the values that it filled", async () => {
    submitPublicRegistration.mockResolvedValue({ ok: true });
    const event = formEvent();
    const name = document.createElement("input");
    name.name = "first_name";
    event.currentTarget.appendChild(name);
    settleLookup.mockImplementation(async () => {
      expect(submitPublicRegistration).not.toHaveBeenCalled();
      name.value = "Lucía";
    });
    await submitRegistrationForm(event, base);
    expect(submitPublicRegistration).toHaveBeenCalledWith("es", expect.objectContaining({ first_name: "Lucía" }));
  });

  it("asks for the birth date before it calls the server", async () => {
    const event = formEvent();
    event.currentTarget.querySelector("input")!.value = "";
    await submitRegistrationForm(event, base);
    expect(setMsg).toHaveBeenLastCalledWith(dictEn.register.birthDateIncomplete);
    expect(submitPublicRegistration).not.toHaveBeenCalled();
    expect(setBusy).toHaveBeenLastCalledWith(false);
  });

  it("navigates when the server returns payPath", async () => {
    submitPublicRegistration.mockResolvedValue({ ok: true, payPath: "/es/matricula/w1/tok" });
    await submitRegistrationForm(formEvent(), base);
    expect(navigate).toHaveBeenCalledWith("/es/matricula/w1/tok");
    expect(setSuccessOpen).not.toHaveBeenCalled();
    expect(setBusy).not.toHaveBeenCalledWith(false);
  });

  it("stays on the page when the form cannot navigate", async () => {
    const onRegistered = vi.fn();
    submitPublicRegistration.mockResolvedValue({ ok: true, payPath: "/es/matricula/w1/tok" });
    await submitRegistrationForm(formEvent(), { ...base, navigate: undefined, onRegistered });
    expect(setSuccessOpen).toHaveBeenCalledWith(true);
    expect(onRegistered).toHaveBeenCalled();
    expect(setBusy).toHaveBeenLastCalledWith(false);
  });

  it("shows the review message in the success dialog", async () => {
    submitPublicRegistration.mockResolvedValue({ ok: true, message: dictEn.bundlePricing.submit.review });
    await submitRegistrationForm(formEvent(), base);
    expect(setSuccessMessage).toHaveBeenCalledWith(dictEn.bundlePricing.submit.review);
    expect(setSuccessOpen).toHaveBeenCalledWith(true);
  });

  it("keeps the generic dialog when success has no payPath or message", async () => {
    submitPublicRegistration.mockResolvedValue({ ok: true });
    await submitRegistrationForm(formEvent(), base);
    expect(setSuccessMessage).toHaveBeenCalledWith(null);
    expect(setSuccessOpen).toHaveBeenCalledWith(true);
  });

  it("shows the failure message from the server", async () => {
    submitPublicRegistration.mockResolvedValue({
      ok: false,
      message: "The quote is not available. Code: bundle_quote_unavailable",
      code: "bundle_quote_unavailable",
    });
    await submitRegistrationForm(formEvent(), base);
    expect(setMsgTone).toHaveBeenCalledWith("error");
    expect(setMsg).toHaveBeenCalledWith("The quote is not available. Code: bundle_quote_unavailable");
    expect(setSuccessOpen).not.toHaveBeenCalled();
  });
});
