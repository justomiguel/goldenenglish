import { BankTransferInstructionsPanel } from "@/components/molecules/BankTransferInstructionsPanel";
import type { PublicEventSurfaceVariant } from "@/lib/events/publicEventSurfaceVariant";

interface EventRegisterBankTransferInstructionsProps {
  title: string;
  instructions: string;
  emptyLegend?: string;
  surfaceVariant?: PublicEventSurfaceVariant;
}

export function EventRegisterBankTransferInstructions({
  title,
  instructions,
  emptyLegend,
  surfaceVariant = "default",
}: EventRegisterBankTransferInstructionsProps) {
  return (
    <BankTransferInstructionsPanel
      title={title}
      instructions={instructions}
      emptyLegend={emptyLegend}
      surfaceVariant={surfaceVariant}
    />
  );
}
