export function registrationIntentLabel(
  labels: { intentReserve: string; intentTrial: string; intentDropIn?: string },
  intent?: "reserve" | "trial" | "drop_in",
): string {
  if (intent === "trial") return labels.intentTrial;
  if (intent === "drop_in") return labels.intentDropIn ?? labels.intentReserve;
  return labels.intentReserve;
}
