import { AcademicSectionFeesPanel, type AcademicSectionFeesPanelProps } from "@/components/organisms/AcademicSectionFeesPanel";
import { AcademicSectionBundleGroupNote } from "@/components/molecules/AcademicSectionBundleGroupNote";
import { loadSectionBundleGroup } from "@/lib/billing/bundlePricing/server/loadSectionBundleGroup";
import { optionalBundleClient } from "@/lib/billing/bundlePricing/server/optionalBundleClient";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function AcademicSectionFeesSlot({
  cohortId,
  ...panel
}: AcademicSectionFeesPanelProps & { cohortId: string }) {
  const admin = await optionalBundleClient();
  const group = admin ? await loadSectionBundleGroup(admin, cohortId, panel.sectionId) : null;
  if (!group) return <AcademicSectionFeesPanel {...panel} />;
  const { setup } = (await getDictionary(panel.locale)).bundlePricing;
  return (
    <div className="space-y-4">
      <AcademicSectionBundleGroupNote
        locale={panel.locale}
        cohortId={cohortId}
        group={group}
        sectionGroup={setup.sectionGroup}
        sectionNoGroup={setup.sectionNoGroup}
        openPricing={setup.openPricing}
      />
      <AcademicSectionFeesPanel {...panel} />
    </div>
  );
}
