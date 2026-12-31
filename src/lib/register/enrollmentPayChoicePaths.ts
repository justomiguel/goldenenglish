import type { RegistrationPublicPayMethod } from "@/lib/register/resolveRegistrationPublicPayMethods";

export type EnrollmentPayChoicePath = "online" | "transfer" | "cash";

export function enrollmentPayChoicePaths(input: {
  methods: RegistrationPublicPayMethod[];
  transferInstructions: string | null | undefined;
  cash: boolean;
}): EnrollmentPayChoicePath[] {
  const paths: EnrollmentPayChoicePath[] = [];
  if (input.methods.includes("flow") || input.methods.includes("mercadopago")) {
    paths.push("online");
  }
  if (input.methods.includes("transfer")) {
    paths.push("transfer");
  }
  if (input.cash) paths.push("cash");
  return paths;
}
