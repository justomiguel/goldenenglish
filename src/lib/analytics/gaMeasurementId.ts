const MEASUREMENT_ID = /^G-[A-Z0-9]+$/;

/** Accept only a GA4 measurement id. Anything else stays off. */
export function readGaMeasurementId(raw: string | null | undefined): string | null {
  const id = raw?.trim() ?? "";
  return MEASUREMENT_ID.test(id) ? id : null;
}
