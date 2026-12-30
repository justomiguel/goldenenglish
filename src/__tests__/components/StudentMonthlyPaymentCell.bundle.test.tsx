import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { StudentMonthlyPaymentCell } from "@/components/student/StudentMonthlyPaymentCell";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: included and needs-review cells show shared bundle copy and open their detail.

const onFocus = vi.fn();
const labels = dictEn.dashboard.student.monthly;

function cell(status: "included" | "needs-review") {
  return {
    month: 8,
    year: 2026,
    status,
    expectedAmount: status === "included" ? 0 : null,
    fullMonthExpectedAmount: status === "included" ? 0 : null,
    currency: "CLP",
    proration: null,
    recordedAmount: null,
    paymentId: null,
    receiptSignedUrl: null,
    isCurrent: false,
  };
}

describe("StudentMonthlyPaymentCell bundle states", () => {
  it("shows included and lets the person open the month", () => {
    render(
      <BundleMonthLabelsProvider
        labels={{
          included: dictEn.bundlePricing.shared.included,
          pricePending: dictEn.bundlePricing.shared.pricePending,
        }}
      >
        <StudentMonthlyPaymentCell
          cell={cell("included")}
          monthLabel="Aug"
          labels={labels}
          isFocused={false}
          onFocus={onFocus}
        />
      </BundleMonthLabelsProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Included/ }));
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("shows price pending confirmation", () => {
    render(
      <BundleMonthLabelsProvider
        labels={{
          included: dictEn.bundlePricing.shared.included,
          pricePending: dictEn.bundlePricing.shared.pricePending,
        }}
      >
        <StudentMonthlyPaymentCell
          cell={cell("needs-review")}
          monthLabel="Aug"
          labels={labels}
          isFocused={false}
          onFocus={onFocus}
        />
      </BundleMonthLabelsProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Price pending confirmation/ }));
    expect(onFocus).toHaveBeenCalledTimes(2);
  });
});
