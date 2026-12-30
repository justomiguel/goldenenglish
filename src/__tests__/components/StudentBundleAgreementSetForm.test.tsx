// REGRESSION CHECK: a needs_review line shows the pending price label.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { dictEn } from "@/test/dictEn";
import { StudentBundleAgreementSetForm } from "@/components/dashboard/StudentBundleAgreementSetForm";

describe("StudentBundleAgreementSetForm", () => {
  it("shows a pending price and keeps remove disabled without an agreement", () => {
    render(
      <StudentBundleAgreementSetForm
        locale="en"
        set={{
          sectionKey: "m1,f1",
          months: [{ year: 2027, month: 1 }],
          currency: "CLP",
          status: "needs_review",
          total: 0,
          storedTotal: 0,
          reasons: ["program_mix"],
          agreedTotal: null,
          lines: [{ sectionId: "m1", sectionName: "M1", amount: 0, state: "needs_review" }],
        }}
        draft=""
        busy={false}
        confirmOpen={false}
        copy={dictEn.bundlePricing.agreement}
        shared={dictEn.bundlePricing.shared}
        onDraft={vi.fn()}
        onSave={vi.fn()}
        onAskRemove={vi.fn()}
        onConfirmRemove={vi.fn()}
        onCancelRemove={vi.fn()}
      />,
    );
    expect(screen.getByText(dictEn.bundlePricing.shared.pricePending)).toBeInTheDocument();
    const { monthlyTotal, pricePending } = dictEn.bundlePricing.shared;
    expect(screen.getByText(`${monthlyTotal}: ${pricePending}`)).toBeInTheDocument();
    expect(screen.getByText(dictEn.bundlePricing.agreement.inactive)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: dictEn.bundlePricing.agreement.remove })).toBeDisabled();
  });
});
