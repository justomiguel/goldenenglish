import type { SectionCollectionsStudentRow } from "@/types/sectionCollections";

export type SectionCollectionsExportMarkerLabels = {
  paidMarker: string;
  pendingMarker: string;
  rejectedMarker: string;
  exemptMarker: string;
  outOfPeriodMarker: string;
  noPlanMarker: string;
  overdueMarker: string;
  upcomingMarker: string;
  includedMarker?: string;
  pendingPriceMarker?: string;
};

export function sectionCollectionsExportStatusMarker(
  cell: SectionCollectionsStudentRow["row"]["cells"][number],
  todayIdx: number,
  labels: SectionCollectionsExportMarkerLabels,
): string {
  switch (cell.status) {
    case "approved":
      return labels.paidMarker;
    case "pending":
      return labels.pendingMarker;
    case "rejected":
      return labels.rejectedMarker;
    case "exempt":
      return labels.exemptMarker;
    case "out-of-period":
      return labels.outOfPeriodMarker;
    case "no-plan":
      return labels.noPlanMarker;
    case "included":
      return labels.includedMarker ?? "";
    case "needs-review":
      return labels.pendingPriceMarker ?? "";
    case "due": {
      const idx = cell.year * 12 + cell.month;
      return idx < todayIdx ? labels.overdueMarker : labels.upcomingMarker;
    }
    default:
      return "";
  }
}
