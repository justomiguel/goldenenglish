import type { BundleSection } from "@/types/bundlePricing";

interface BundleSectionChecklistProps {
  sections: BundleSection[];
  selected: string[];
  onToggle: (id: string) => void;
}

export function BundleSectionChecklist({ sections, selected, onToggle }: BundleSectionChecklistProps) {
  const checked = new Set(selected);
  return (
    <ul className="grid max-h-80 gap-x-6 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
      {sections.map((section) => (
        <li key={section.id}>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={checked.has(section.id)} onChange={() => onToggle(section.id)} />
            {section.name}
          </label>
        </li>
      ))}
    </ul>
  );
}
