import type { BundlePlan, BundleSection } from "@/types/bundlePricing";

export function bundleSection(id: string, over: Partial<BundleSection> = {}): BundleSection {
  return {
    id,
    name: id.toUpperCase(),
    slots: [{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00" }],
    startsOn: "2027-01-04",
    endsOn: "2027-02-26",
    groupId: "workshops",
    includedSectionIds: [],
    ownMonthlyFee: 0,
    dropInEnabled: true,
    archived: false,
    ...over,
  };
}

function at(day: number, hour: number) {
  return [{ dayOfWeek: day, startTime: `${hour}:00`, endTime: `${hour + 1}:00` }];
}

/** Pure fixture with the Verano 2027 price list. No two sections overlap. */
export function bundlePlanFixture(over: Partial<BundlePlan> = {}): BundlePlan {
  const base = { description: null, addonAmount: null, reviewWithOtherPrograms: false };
  return {
    id: "plan",
    cohortId: "cohort",
    currency: "CLP",
    isActive: true,
    dropInAmount: 9000,
    allowDiscountRequest: true,
    groups: [
      {
        ...base,
        id: "workshops",
        name: "Talleres",
        description: "4 clases",
        role: "addon",
        unit: "weekly_slot",
        addonAmount: 15000,
        tiers: [
          { units: 1, amount: 30000 },
          { units: 2, amount: 48000 },
          { units: 3, amount: 67000 },
          { units: 4, amount: 80000 },
        ],
      },
      {
        ...base,
        id: "formative",
        name: "Formativos",
        role: "program",
        unit: "section",
        tiers: [
          { units: 1, amount: 65000 },
          { units: 2, amount: 97500 },
        ],
      },
      {
        ...base,
        id: "mini",
        name: "Mini Kids",
        role: "program",
        unit: "section",
        reviewWithOtherPrograms: true,
        tiers: [{ units: 1, amount: 48000 }],
      },
      {
        ...base,
        id: "tech",
        name: "Technique",
        role: "program",
        unit: "section",
        reviewWithOtherPrograms: true,
        tiers: [{ units: 1, amount: 55000 }],
      },
    ],
    sections: [
      bundleSection("w1", { slots: at(1, 10) }),
      bundleSection("w2", { slots: at(2, 10) }),
      bundleSection("w3", { slots: at(3, 10) }),
      bundleSection("w4", { slots: at(4, 10) }),
      bundleSection("w5", { slots: at(5, 10) }),
      bundleSection("f1", { groupId: "formative", slots: at(1, 12) }),
      bundleSection("f2", { groupId: "formative", slots: at(2, 12) }),
      bundleSection("f3", { groupId: "formative", slots: at(3, 12) }),
      bundleSection("m1", { groupId: "mini", slots: at(4, 12) }),
      bundleSection("t1", { groupId: "tech", slots: at(5, 12), includedSectionIds: ["w4"] }),
    ],
    ...over,
  };
}
