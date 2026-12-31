import type { PaymentGatewayProvider } from "@/types/paymentGateway";

export type RegistrationPublicPayMethod = PaymentGatewayProvider | "transfer";

export function resolveRegistrationPublicPayMethods(input: {
  enabledGateways: PaymentGatewayProvider[];
  transferInstructions: string | null | undefined;
}): RegistrationPublicPayMethod[] {
  return [...input.enabledGateways, "transfer"];
}
