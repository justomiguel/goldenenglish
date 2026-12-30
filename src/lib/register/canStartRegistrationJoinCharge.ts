import { registrationIsActionable } from "@/lib/register/registrationIsActionable";

export function canStartRegistrationJoinCharge(row: {
  intent?: "reserve" | "trial" | "drop_in";
  status: string;
}): boolean {
  if (row.intent === "drop_in") return false;
  return row.intent === "trial" && registrationIsActionable(row.status);
}
