"use client";

import { CalendarDays, CalendarRange } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import type { BundlePickerMode } from "@/lib/billing/bundlePricing/bundlePickerPreview";
import type { BundleRegisterCopy } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";

interface BundleSectionModeSwitchProps {
  copy: BundleRegisterCopy["picker"];
  mode: BundlePickerMode;
  onModeChange: (mode: BundlePickerMode) => void;
}

export function BundleSectionModeSwitch({ copy, mode, onModeChange }: BundleSectionModeSwitchProps) {
  const modes = [
    { id: "monthly" as const, label: copy.modeMonthly, Icon: CalendarRange },
    { id: "drop_in" as const, label: copy.modeDropIn, Icon: CalendarDays },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex" role="group" aria-label={copy.title}>
      {modes.map(({ id, label, Icon }) => (
        <Button
          key={id}
          type="button"
          variant={mode === id ? "primary" : "ghost"}
          className="min-h-11 border border-[var(--color-border)]"
          aria-pressed={mode === id}
          onClick={() => onModeChange(id)}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          {label}
        </Button>
      ))}
    </div>
  );
}
