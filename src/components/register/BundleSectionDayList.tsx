"use client";

import type { BundlePickerGroup } from "@/lib/billing/bundlePricing/bundlePickerRows";

interface BundleSectionDayListProps {
  groups: BundlePickerGroup[];
  inputType: "checkbox" | "radio";
  rowClassName: string;
  onToggle: (id: string) => void;
}

export function BundleSectionDayList({ groups, inputType, rowClassName, onToggle }: BundleSectionDayListProps) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <fieldset key={group.key} className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-[var(--color-foreground)]">{group.title}</legend>
          <div className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
            {group.rows.map((row) => {
              const noteId = `bundle-note-${row.id}`;
              return (
                <label
                  key={row.id}
                  className={`flex items-start gap-3 px-2 text-sm text-[var(--color-foreground)] transition-colors ${rowClassName} ${
                    row.checked ? "bg-[var(--color-muted)]" : ""
                  } ${row.disabled ? "cursor-default" : "cursor-pointer hover:bg-[var(--color-muted)]"}`}
                >
                  <input
                    type={inputType}
                    name={inputType === "radio" ? "bundle_drop_in_choice" : undefined}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
                    checked={row.checked}
                    disabled={row.disabled}
                    onChange={() => onToggle(row.id)}
                    aria-label={row.name}
                    aria-describedby={noteId}
                  />
                  <span id={noteId} className="min-w-0 flex-1">
                    <span
                      aria-hidden
                      className={`block font-medium ${row.disabled && !row.checked ? "text-[var(--color-muted-foreground)]" : ""}`}
                    >
                      {row.name}
                    </span>
                    {row.schedule ? (
                      <span className="block text-[var(--color-muted-foreground)]">{row.schedule}</span>
                    ) : null}
                    {row.note ? <span className="block text-[var(--color-muted-foreground)]">{row.note}</span> : null}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
