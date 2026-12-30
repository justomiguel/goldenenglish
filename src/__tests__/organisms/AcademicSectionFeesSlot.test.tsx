// REGRESSION CHECK: the fees slot shows the group note only when the cohort owns the plan.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AcademicSectionFeesSlot } from "@/components/organisms/AcademicSectionFeesSlot";

vi.mock("@/components/organisms/AcademicSectionFeesPanel", () => ({
  AcademicSectionFeesPanel: () => <div>Fees panel</div>,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: async () => ({}),
}));
const loadSectionBundleGroup = vi.fn();
vi.mock("@/lib/billing/bundlePricing/server/loadSectionBundleGroup", () => ({
  loadSectionBundleGroup: (...args: unknown[]) => loadSectionBundleGroup(...args),
}));
vi.mock("@/lib/i18n/dictionaries", () => ({
  getDictionary: async () => ({
    bundlePricing: {
      setup: {
        sectionGroup: "Price group: {name}",
        sectionNoGroup: "This class has no price group.",
        openPricing: "Open the pricing tab",
      },
    },
  }),
}));

const panel = {
  dict: { summary: {}, amountsTitle: "A", amountsLead: "A", chargeRulesTitle: "C", chargeRulesLead: "C" },
  locale: "en",
  sectionId: "s1",
  asOfYear: 2026,
  asOfMonth: 1,
  feePlans: [],
  feePlansDict: {},
  systemCurrency: "CLP",
  enrollmentFeeAmount: 0,
  storedEnrollmentFeeAmount: null,
  cohortDefaultEnrollmentFeeAmount: null,
  cohortDefaultMonthlyFee: null,
  enrollmentFeeDict: {},
  trialOfferDict: {},
  storedOffersTrial: null,
  storedTrialFeeAmount: null,
  cohortOffersTrial: false,
  cohortTrialFeeAmount: 0,
  chargeMode: "prorate_by_classes",
  monthlyFeeChargeModeDict: {},
  allowAdvance: false,
  allowAdvanceMonthlyPaymentDict: {},
} as never;

describe("AcademicSectionFeesSlot", () => {
  it("hides the note when the cohort has no plan", async () => {
    loadSectionBundleGroup.mockResolvedValueOnce(null);
    render(await AcademicSectionFeesSlot({ ...panel, cohortId: "other" }));
    expect(screen.getByText("Fees panel")).toBeInTheDocument();
    expect(screen.queryByText("Open the pricing tab")).not.toBeInTheDocument();
  });

  it("shows the group and the pricing link for the plan cohort", async () => {
    loadSectionBundleGroup.mockResolvedValueOnce({ groupId: "g", groupName: "Talleres" });
    render(await AcademicSectionFeesSlot({ ...panel, cohortId: "cohort" }));
    expect(screen.getByText("Price group: Talleres")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the pricing tab" })).toBeInTheDocument();
  });
});
