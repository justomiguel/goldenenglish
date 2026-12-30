"use client";

import { Pencil, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import type { Dictionary } from "@/types/i18n";
import type { AdminRegistrationRow } from "@/types/adminRegistration";

type Labels = Dictionary["admin"]["registrations"];

export function AdminRegistrationFunnelFooter({
  labels,
  disabled,
  row,
  showBack,
  onEdit,
  onDelete,
  onClose,
  onBack,
}: {
  labels: Labels;
  disabled: boolean;
  row: AdminRegistrationRow;
  showBack: boolean;
  onEdit: (row: AdminRegistrationRow) => void;
  onDelete: (row: AdminRegistrationRow) => void;
  onClose: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
      <div className="flex flex-row gap-2">
        <Button type="button" variant="primary" className="min-h-11 flex-1" disabled={disabled} onClick={() => { onClose(); onEdit(row); }}>
          <Pencil className="h-4 w-4" aria-hidden />
          {labels.editTitle}
        </Button>
        <Button type="button" variant="destructive" className="min-h-11 flex-1" disabled={disabled} onClick={() => { onClose(); onDelete(row); }}>
          <Trash2 className="h-4 w-4" aria-hidden />
          {labels.delete}
        </Button>
      </div>
      {showBack ? (
        <Button type="button" variant="ghost" className="min-h-11 justify-start" disabled={disabled} onClick={onBack}>
          <Undo2 className="h-4 w-4" aria-hidden />
          {labels.funnel.back}
        </Button>
      ) : null}
    </div>
  );
}
