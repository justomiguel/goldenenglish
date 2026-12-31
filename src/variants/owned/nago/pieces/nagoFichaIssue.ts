import type { ZodError } from "zod";
import type { Dictionary } from "@/types/i18n";

export type NagoFichaIssueCode =
  | "ficha_field_required"
  | "ficha_field_too_long"
  | "ficha_field_invalid";

/** First rejected field of a ficha. `field` is the last key of the path. */
export function firstNagoFichaIssue(error: ZodError): { code: NagoFichaIssueCode; field: string } {
  const issue = error.issues[0];
  const field = String(issue?.path.at(-1) ?? "");
  if (issue?.code === "too_big") return { code: "ficha_field_too_long", field };
  if (issue?.code === "too_small" || issue?.message === "required") {
    return { code: "ficha_field_required", field };
  }
  return { code: "ficha_field_invalid", field };
}

type FichaDict = Pick<Dictionary["register"], "nagoPack" | "nagoProtocol">;

/** Visible label of a ficha field. An unknown field returns its own key. */
export function nagoFichaFieldLabel(field: string, dict: FichaDict): string {
  const pack = dict.nagoPack;
  const labels: Record<string, string> = {
    nationality: pack.nationality,
    address: pack.address,
    commune: pack.commune,
    school: pack.school,
    healthInsurance: pack.healthInsurance,
    healthInsuranceOther: pack.healthInsuranceOtherSpecify,
    bloodType: pack.bloodType,
    allergiesDetail: `${pack.careAllergies}: ${pack.specify}`,
    medicalConditionDetail: `${pack.careCondition}: ${pack.specify}`,
    preferredHealthCenter: pack.preferredHealthCenter,
    emergencyName: `${pack.emergencyTitle}: ${pack.emergencyName}`,
    emergencyRelationship: `${pack.emergencyTitle}: ${pack.emergencyRelationship}`,
    emergencyPhone: `${pack.emergencyTitle}: ${pack.emergencyPhone}`,
    signerName: dict.nagoProtocol.signerName,
    signerDni: dict.nagoProtocol.signerDni,
  };
  return labels[field] ?? field;
}
