import {
  formatNagoCareDietNote,
  formatNagoCareHealthNote,
  formatNagoHomeAddress,
} from "@/variants/owned/nago/pieces/formatNagoFichaFields";
import type { NagoCareNoteLabels, NagoTenantExtras } from "@/variants/owned/nago/pieces/types";

export interface NagoProfileFillSource {
  home_address_text?: unknown;
  care_health_note?: unknown;
  care_diet_note?: unknown;
}

function isBlank(value: unknown): boolean {
  return String(value ?? "").trim() === "";
}

/** Address and care notes from a ficha. It fills blank profile fields only. */
export function buildNagoProfileFill(
  current: NagoProfileFillSource | null | undefined,
  extras: NagoTenantExtras,
  labels: NagoCareNoteLabels,
): Record<string, string> {
  const patch: Record<string, string> = {};
  if (isBlank(current?.home_address_text)) {
    patch.home_address_text = formatNagoHomeAddress(extras);
  }
  if (isBlank(current?.care_health_note)) {
    patch.care_health_note = formatNagoCareHealthNote(extras, labels);
  }
  if (isBlank(current?.care_diet_note)) {
    patch.care_diet_note = formatNagoCareDietNote(extras, labels);
  }
  return patch;
}
