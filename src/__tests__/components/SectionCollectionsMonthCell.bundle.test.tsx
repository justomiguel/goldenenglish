import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { SectionCollectionsMonthCell } from "@/components/dashboard/admin/finance/SectionCollectionsMonthCell";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: admin collections cells show shared included and price-pending copy.

const labels = {
  statusApproved: "Approved",
  statusPending: "Pending",
  statusRejected: "Rejected",
  statusExempt: "Exempt",
  statusDue: "Due",
  statusOutOfPeriod: "Out of period",
  statusNoPlan: "No plan",
  expectedAmount: "Expected",
};

describe("SectionCollectionsMonthCell bundle states", () => {
  it("shows included copy from the provider", () => {
    render(
      <BundleMonthLabelsProvider
        labels={{
          included: dictEn.bundlePricing.shared.included,
          pricePending: dictEn.bundlePricing.shared.pricePending,
        }}
      >
        <SectionCollectionsMonthCell
          cell={{
            month: 8,
            year: 2026,
            status: "included",
            expectedAmount: 0,
            fullMonthExpectedAmount: 0,
            currency: "CLP",
            proration: null,
            recordedAmount: null,
            paymentId: null,
            receiptSignedUrl: null,
            isCurrent: false,
          }}
          monthLabel="Aug"
          todayMonth={8}
          year={2026}
          ariaPrefix="Ana"
          locale="en"
          labels={labels}
        />
      </BundleMonthLabelsProvider>,
    );
    expect(screen.getByRole("button", { name: /Included/ })).toBeInTheDocument();
  });
});
