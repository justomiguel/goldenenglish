"use client";

import { CreditCard, Landmark } from "lucide-react";
import type { RegistrationMatriculaPayActionLabels } from "@/components/register/RegistrationMatriculaPayActions";
import type { RegistrationPublicPayMethod } from "@/lib/register/resolveRegistrationPublicPayMethods";

const btnClass =
  "inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-primary-foreground)] disabled:opacity-60";

export function RegistrationEnrollmentPayOnlinePanel({
  methods,
  labels,
  pending,
  onFlow,
  onMercadoPago,
}: {
  methods: RegistrationPublicPayMethod[];
  labels: RegistrationMatriculaPayActionLabels;
  pending: boolean;
  onFlow: () => void;
  onMercadoPago: () => void;
}) {
  const online = methods.includes("flow") || methods.includes("mercadopago");
  return (
    <div className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      {methods.includes("flow") ? (
        <button type="button" className={btnClass} disabled={pending} onClick={onFlow}>
          <CreditCard className="h-4 w-4" aria-hidden />
          {labels.flow}
        </button>
      ) : null}
      {methods.includes("mercadopago") ? (
        <button type="button" className={btnClass} disabled={pending} onClick={onMercadoPago}>
          <Landmark className="h-4 w-4" aria-hidden />
          {labels.mercadoPago}
        </button>
      ) : null}
      {online ? null : (
        <p className="text-sm text-[var(--color-muted-foreground)]">{labels.onlineEmpty}</p>
      )}
    </div>
  );
}
