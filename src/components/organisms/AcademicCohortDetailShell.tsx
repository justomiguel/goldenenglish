"use client";

import { useEffect, useId, useMemo, type ReactNode } from "react";
import { usePersistentPageTab } from "@/hooks/usePersistentPageTab";
import { Inbox, LayoutDashboard, Layers, Tags, TriangleAlert } from "lucide-react";
import {
  UnderlineTabBar,
  underlinePanelId,
  underlineTabId,
  type UnderlineTabItem,
} from "@/components/molecules/UnderlineTabBar";
import {
  ADMIN_TOUR_ANCHORS,
  ADMIN_TUTORIAL_ACTIVATE_COHORT_SECTIONS_TAB_EVENT,
} from "@/lib/admin-tutorials/selectors";

export type AcademicCohortDetailTabId =
  | "overview"
  | "sections"
  | "retention"
  | "transfers"
  | "pricing";

export interface AcademicCohortDetailShellLabels {
  tablistAria: string;
  overview: string;
  overviewLead: string;
  sections: string;
  retention: string;
  retentionLead: string;
  transfers: string;
  transfersLead: string;
  pricing?: string;
  pricingLead?: string;
}

export interface AcademicCohortDetailShellProps {
  labels: AcademicCohortDetailShellLabels;
  defaultTab?: AcademicCohortDetailTabId;
  overview: ReactNode;
  sections: ReactNode;
  retention: ReactNode;
  transferInbox: ReactNode;
  pricing?: ReactNode;
}

const BASE_ORDER: AcademicCohortDetailTabId[] = ["overview", "sections", "retention", "transfers"];

export function AcademicCohortDetailShell({
  labels,
  defaultTab = "overview",
  overview,
  sections,
  retention,
  transferInbox,
  pricing,
}: AcademicCohortDetailShellProps) {
  const idPrefix = useId().replace(/:/g, "");
  const order = pricing ? [...BASE_ORDER, "pricing" as const] : BASE_ORDER;
  const fallback = order.includes(defaultTab) ? defaultTab : "overview";
  const { value: tab, setValue: setTab } = usePersistentPageTab<AcademicCohortDetailTabId>({
    allowed: order,
    fallback,
  });

  useEffect(() => {
    const onActivateSections = () => setTab("sections");
    window.addEventListener(ADMIN_TUTORIAL_ACTIVATE_COHORT_SECTIONS_TAB_EVENT, onActivateSections);
    return () => {
      window.removeEventListener(ADMIN_TUTORIAL_ACTIVATE_COHORT_SECTIONS_TAB_EVENT, onActivateSections);
    };
  }, [setTab]);

  const items: UnderlineTabItem[] = useMemo(
    () => [
      {
        id: "overview",
        label: labels.overview,
        Icon: LayoutDashboard,
        tourId: ADMIN_TOUR_ANCHORS.cohortDetailTabOverview,
      },
      {
        id: "sections",
        label: labels.sections,
        Icon: Layers,
        tourId: ADMIN_TOUR_ANCHORS.cohortSectionsTab,
      },
      {
        id: "retention",
        label: labels.retention,
        Icon: TriangleAlert,
        tourId: ADMIN_TOUR_ANCHORS.cohortDetailTabRetention,
      },
      {
        id: "transfers",
        label: labels.transfers,
        Icon: Inbox,
        tourId: ADMIN_TOUR_ANCHORS.cohortDetailTabTransfers,
      },
      ...(pricing && labels.pricing
        ? [{ id: "pricing", label: labels.pricing, Icon: Tags }]
        : []),
    ],
    [labels.overview, labels.sections, labels.retention, labels.transfers, labels.pricing, pricing],
  );

  const panelContent: Record<AcademicCohortDetailTabId, ReactNode> = {
    overview: (
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-muted-foreground)]">{labels.overviewLead}</p>
        {overview}
      </div>
    ),
    sections,
    retention: (
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-muted-foreground)]">{labels.retentionLead}</p>
        {retention}
      </div>
    ),
    transfers: (
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-muted-foreground)]">{labels.transfersLead}</p>
        {transferInbox}
      </div>
    ),
    pricing: pricing ? (
      <div className="space-y-4">
        {labels.pricingLead ? (
          <p className="text-sm text-[var(--color-muted-foreground)]">{labels.pricingLead}</p>
        ) : null}
        {pricing}
      </div>
    ) : null,
  };

  return (
    <div
      className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] shadow-[var(--shadow-soft)]"
      data-tour="academic-cohort-detail"
    >
      <div data-tour={ADMIN_TOUR_ANCHORS.cohortDetailTabs}>
        <UnderlineTabBar
          idPrefix={idPrefix}
          ariaLabel={labels.tablistAria}
          items={items}
          value={tab}
          onChange={(id) => setTab(id as AcademicCohortDetailTabId)}
          dense
        />
      </div>
      {order.map((t) => {
        const selected = tab === t;
        return (
          <div
            key={t}
            id={underlinePanelId(idPrefix, t)}
            role="tabpanel"
            aria-labelledby={underlineTabId(idPrefix, t)}
            hidden={!selected}
            tabIndex={0}
            className="px-4 py-4 outline-none sm:px-5 sm:py-5 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2"
          >
            {panelContent[t]}
          </div>
        );
      })}
    </div>
  );
}
