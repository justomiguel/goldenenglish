"use client";

import { Banknote } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import type { RegistrationMatriculaPayActionLabels } from "@/components/register/RegistrationMatriculaPayActions";

export function RegistrationEnrollmentPayCashPanel({
  labels,
  pending,
  onCash,
}: {
  labels: RegistrationMatriculaPayActionLabels;
  pending: boolean;
  onCash: () => void;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
      {labels.cashHint ? (
        <p className="text-sm text-[var(--color-muted-foreground)]">{labels.cashHint}</p>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 w-full border border-[var(--color-border)]"
        disabled={pending}
        onClick={onCash}
      >
        <Banknote className="h-4 w-4" aria-hidden />
        {labels.cash}
      </Button>
    </div>
  );
}
