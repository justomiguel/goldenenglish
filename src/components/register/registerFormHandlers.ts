import type { FormEvent } from "react";
import { submitSectionLinkRegistration } from "@/app/[locale]/i/actions";
import { submitPublicRegistration } from "@/app/[locale]/register/actions";
import type { SectionEnrollmentLinkContext } from "@/lib/register/sectionEnrollmentLink";
import type { RegistrationExtrasPackId } from "@/lib/register/packs/extrasPackForTemplateKind";
import { publicRegistrationInputFromFormData } from "@/lib/register/publicRegistrationInputFromFormData";
import type { RegisterIntent } from "@/lib/settings/resolveRegisterIntent";
import type { Dictionary } from "@/types/i18n";

export async function submitRegistrationForm(
  e: FormEvent<HTMLFormElement>,
  input: {
    dict: Dictionary["register"];
    locale: string;
    extrasPack: RegistrationExtrasPackId | null;
    intent: RegisterIntent;
    enrollmentLink?: SectionEnrollmentLinkContext;
    /** Waits for a document lookup that is still running. */
    settleLookup: (dni: string) => Promise<void>;
    setBusy: (value: boolean) => void;
    setMsg: (value: string | null) => void;
    setMsgTone: (value: "error" | "muted") => void;
    resetOutcome: () => void;
    setSuccessOpen: (value: boolean) => void;
    onRegistered?: () => void;
    /** Opens the pay page. Without it, the form shows the success dialog. */
    navigate?: (path: string) => void;
    setSuccessMessage?: (value: string | null) => void;
  },
): Promise<void> {
  e.preventDefault();
  const form = e.currentTarget;
  input.setBusy(true);
  input.setMsg(null);
  input.setMsgTone("error");
  let leaving = false;
  try {
    await input.settleLookup(String(new FormData(form).get("dni") ?? ""));
    // Read the form after the lookup, because a match can fill empty fields.
    const raw = publicRegistrationInputFromFormData(new FormData(form), input.extrasPack, input.intent);
    if (raw.birth_date.length !== 10) {
      input.setMsg(input.dict.birthDateIncomplete);
      return;
    }
    const res = input.enrollmentLink
      ? await submitSectionLinkRegistration(input.locale, input.enrollmentLink.token, raw)
      : await submitPublicRegistration(input.locale, raw);
    if (res.ok) {
      if (res.payPath && input.navigate) {
        leaving = true;
        input.navigate(res.payPath);
        return;
      }
      form.reset();
      input.resetOutcome();
      input.setSuccessMessage?.(res.message ?? null);
      input.setSuccessOpen(true);
      input.onRegistered?.();
      return;
    }
    const closed = res.message === input.dict.closed;
    input.setMsgTone(closed ? "muted" : "error");
    input.setMsg(closed ? input.dict.closed : res.message?.trim() || input.dict.error);
  } finally {
    if (!leaving) input.setBusy(false);
  }
}
