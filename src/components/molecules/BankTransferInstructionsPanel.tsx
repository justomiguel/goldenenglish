import type { PublicEventSurfaceVariant } from "@/lib/events/publicEventSurfaceVariant";
import {
  publicEventRegisterPanelClass,
  publicEventRegisterTypography,
} from "@/lib/events/publicEventSurfaceClasses";

interface BankTransferInstructionsPanelProps {
  title: string;
  instructions: string;
  emptyLegend?: string;
  surfaceVariant?: PublicEventSurfaceVariant;
}

export function BankTransferInstructionsPanel({
  title,
  instructions,
  emptyLegend,
  surfaceVariant = "default",
}: BankTransferInstructionsPanelProps) {
  const trimmed = instructions.trim();
  const legend = emptyLegend?.trim() ?? "";
  const body = trimmed || legend;
  if (!body) return null;
  const typography = publicEventRegisterTypography(surfaceVariant);

  return (
    <section className={publicEventRegisterPanelClass(surfaceVariant)}>
      <h2 className={typography.sectionTitle}>{title}</h2>
      <p className={`whitespace-pre-wrap leading-relaxed ${typography.body}`}>{body}</p>
    </section>
  );
}
