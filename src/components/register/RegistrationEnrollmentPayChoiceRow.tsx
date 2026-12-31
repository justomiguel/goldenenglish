"use client";

import type { LucideIcon } from "lucide-react";
import type { EnrollmentPayChoicePath } from "@/lib/register/enrollmentPayChoicePaths";

const selectedClass: Record<EnrollmentPayChoicePath, string> = {
  online:
    "border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,var(--color-surface))]",
  transfer: "border-[var(--color-secondary)] bg-[var(--color-surface)]",
  cash: "border-[var(--color-border)] bg-[var(--color-muted)]",
};

export function RegistrationEnrollmentPayChoiceRow({
  path,
  name,
  title,
  hint,
  icon: Icon,
  selected,
  onSelect,
}: {
  path: EnrollmentPayChoicePath;
  name: string;
  title: string;
  hint?: string;
  icon: LucideIcon;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 ${
        selected
          ? selectedClass[path]
          : "border-[var(--color-border)] bg-[var(--color-surface)]"
      }`}
    >
      <input
        type="radio"
        name={name}
        className="mt-1 h-4 w-4 shrink-0"
        checked={selected}
        onChange={onSelect}
      />
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="block font-medium text-[var(--color-foreground)]">{title}</span>
        {hint ? (
          <span className="mt-1 block text-sm text-[var(--color-muted-foreground)]">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}
