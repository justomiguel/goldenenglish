import { splitBundleAmount, sumBundleAmounts } from "@/lib/billing/bundlePricing/bundleMoney";
import type {
  BundleAppliedRule,
  BundleEvaluation,
  BundleLine,
  BundlePlan,
  BundlePriceGroup,
  BundleReviewReason,
  BundleSection,
} from "@/types/bundlePricing";

export function bundleUnits(section: BundleSection, group: BundlePriceGroup): number {
  return group.unit === "weekly_slot" ? Math.max(1, section.slots.length) : 1;
}

export function includedBundleSectionIds(plan: BundlePlan, sectionIds: string[]): Set<string> {
  const known = new Set(plan.sections.map((s) => s.id));
  const chosen = new Set(sectionIds);
  const included = new Set<string>();
  for (const section of plan.sections) {
    if (!chosen.has(section.id)) continue;
    for (const id of section.includedSectionIds) {
      if (known.has(id) && id !== section.id) included.add(id);
    }
  }
  return included;
}

export function evaluateBundlePrice(input: {
  plan: BundlePlan;
  sectionIds: string[];
  discountRequested?: boolean;
}): BundleEvaluation {
  const { plan } = input;
  const chosen = new Set(input.sectionIds);
  const included = includedBundleSectionIds(plan, input.sectionIds);
  const sections = plan.sections
    .filter((s) => chosen.has(s.id) || included.has(s.id))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const billable = sections.filter((s) => !included.has(s.id));

  const used = plan.groups
    .map((group) => {
      const members = billable.filter((s) => s.groupId === group.id);
      const units = members.reduce((sum, s) => sum + bundleUnits(s, group), 0);
      return { group, members, units };
    })
    .filter((u) => u.members.length > 0);

  const programs = used.filter((u) => u.group.role === "program");
  const reasons = new Set<BundleReviewReason>();
  const programUnits = programs.reduce((sum, u) => sum + u.units, 0);
  if (programs.length > 1 || (programUnits > 1 && programs.some((u) => u.group.reviewWithOtherPrograms))) {
    reasons.add("program_mix");
  }

  const amounts = new Map<string, number>();
  const rules: BundleAppliedRule[] = [];
  for (const { group, members, units } of used) {
    const asAddon = group.role === "addon" && programs.length === 1 && group.addonAmount != null;
    const amount = asAddon
      ? (group.addonAmount ?? 0) * units
      : group.tiers.find((t) => t.units === units)?.amount;
    if (amount == null) {
      reasons.add("tier_missing");
      continue;
    }
    rules.push({
      groupId: group.id,
      groupName: group.name,
      description: group.description,
      units,
      kind: asAddon ? "addon" : "tier",
      amount,
    });
    const shares = splitBundleAmount(
      amount,
      members.map((s) => bundleUnits(s, group)),
      plan.currency,
    );
    members.forEach((s, i) => amounts.set(s.id, shares[i]));
  }
  const grouped = new Set(used.flatMap((u) => u.members.map((s) => s.id)));
  for (const section of billable) {
    if (grouped.has(section.id)) continue;
    // A new section without a group or a fee must not become free.
    if (section.ownMonthlyFee <= 0) reasons.add("price_missing");
    amounts.set(section.id, section.ownMonthlyFee);
  }
  if (input.discountRequested && plan.allowDiscountRequest) reasons.add("discount_requested");

  const review = reasons.size > 0;
  const lines: BundleLine[] = sections.map((s) => ({
    sectionId: s.id,
    sectionName: s.name,
    amount: review ? 0 : (amounts.get(s.id) ?? 0),
    state: included.has(s.id) ? "included" : review ? "needs_review" : "priced",
  }));
  return {
    status: review ? "needs_review" : "priced",
    currency: plan.currency,
    total: sumBundleAmounts(
      lines.map((l) => l.amount),
      plan.currency,
    ),
    lines,
    rules,
    reasons: [...reasons],
  };
}
