import type { BundlePlan } from "@/types/bundlePricing";
import type { Dictionary } from "@/types/i18n";

export type BundleRegisterCopy = Pick<Dictionary["bundlePricing"], "picker" | "shared" | "errors">;

export type BundleRegisterContact = {
  email: string;
  phone: string;
};

export type BundleRegisterFormContext = {
  plan: BundlePlan;
  today: string;
  copy: BundleRegisterCopy;
  contact: BundleRegisterContact;
  offeredPlanSectionIds: string[];
};

/** Keeps the offered sections and the sections they include. */
export function limitBundlePlanToOffered(plan: BundlePlan, offeredIds: string[]): BundlePlan {
  const offered = new Set(offeredIds);
  const visible = new Set(offeredIds);
  for (const section of plan.sections) {
    if (!offered.has(section.id)) continue;
    for (const id of section.includedSectionIds) visible.add(id);
  }
  const sections = plan.sections.filter((section) => visible.has(section.id));
  const groupIds = new Set(sections.map((section) => section.groupId));
  return { ...plan, sections, groups: plan.groups.filter((group) => groupIds.has(group.id)) };
}
