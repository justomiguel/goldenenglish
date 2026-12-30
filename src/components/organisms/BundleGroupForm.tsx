"use client";

import { Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import type { BundleGroupDraft } from "@/hooks/useBundleGroupEditor";
import type { Dictionary } from "@/types/i18n";

type SetupCopy = Dictionary["bundlePricing"]["setup"];

export function BundleGroupForm({
  draft,
  copy,
  busy,
  onChange,
  onSave,
  onCancel,
}: {
  draft: BundleGroupDraft;
  copy: SetupCopy;
  busy: boolean;
  onChange: (next: BundleGroupDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-3 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] p-4">
      <div>
        <Label htmlFor="bundle-group-name">{copy.groupName}</Label>
        <Input
          id="bundle-group-name"
          maxLength={80}
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="bundle-group-description">{copy.groupDescription}</Label>
        <Input
          id="bundle-group-description"
          maxLength={200}
          value={draft.description}
          onChange={(e) => onChange({ ...draft, description: e.target.value })}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="bundle-group-role">{copy.role}</Label>
          <select
            id="bundle-group-role"
            className="min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            value={draft.role}
            onChange={(e) => onChange({ ...draft, role: e.target.value as BundleGroupDraft["role"] })}
          >
            <option value="program">{copy.roleProgram}</option>
            <option value="addon">{copy.roleAddon}</option>
          </select>
        </div>
        <div>
          <Label htmlFor="bundle-group-unit">{copy.unit}</Label>
          <select
            id="bundle-group-unit"
            className="min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            value={draft.unit}
            onChange={(e) => onChange({ ...draft, unit: e.target.value as BundleGroupDraft["unit"] })}
          >
            <option value="weekly_slot">{copy.unitWeekly}</option>
            <option value="section">{copy.unitSection}</option>
          </select>
        </div>
      </div>
      {draft.role === "addon" ? (
        <div>
          <Label htmlFor="bundle-addon-amount">{copy.addonAmount}</Label>
          <Input
            id="bundle-addon-amount"
            type="number"
            min={0}
            step="any"
            value={draft.addonAmount}
            onChange={(e) => onChange({ ...draft, addonAmount: e.target.value })}
          />
        </div>
      ) : (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.reviewWithOtherPrograms}
            onChange={(e) => onChange({ ...draft, reviewWithOtherPrograms: e.target.checked })}
          />
          {copy.reviewOthers}
        </label>
      )}
      <p className="text-sm font-medium">{copy.tiers}</p>
      {draft.tiers.map((tier, index) => (
        <div key={index} className="flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor={`tier-units-${index}`}>{copy.tierUnits}</Label>
            <Input
              id={`tier-units-${index}`}
              type="number"
              min={1}
              max={50}
              value={tier.units}
              onChange={(e) => {
                const tiers = draft.tiers.map((row, i) =>
                  i === index ? { ...row, units: Number(e.target.value) } : row,
                );
                onChange({ ...draft, tiers });
              }}
            />
          </div>
          <div>
            <Label htmlFor={`tier-amount-${index}`}>{copy.tierAmount}</Label>
            <Input
              id={`tier-amount-${index}`}
              type="number"
              min={0}
              step="any"
              value={tier.amount}
              onChange={(e) => {
                const tiers = draft.tiers.map((row, i) =>
                  i === index ? { ...row, amount: Number(e.target.value) } : row,
                );
                onChange({ ...draft, tiers });
              }}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange({ ...draft, tiers: draft.tiers.filter((_, i) => i !== index) })}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {copy.removeTier}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() =>
          onChange({
            ...draft,
            tiers: [...draft.tiers, { units: Math.max(0, ...draft.tiers.map((t) => t.units)) + 1, amount: 0 }],
          })
        }
      >
        <Plus className="h-4 w-4" aria-hidden />
        {copy.addTier}
      </Button>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onSave} isLoading={busy}>
          <Save className="h-4 w-4" aria-hidden />
          {copy.saveGroup}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          <X className="h-4 w-4" aria-hidden />
          {copy.cancel}
        </Button>
      </div>
    </div>
  );
}
