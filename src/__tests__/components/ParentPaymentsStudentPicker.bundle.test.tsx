import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { ParentPaymentsStudentPicker } from "@/components/pwa/molecules/ParentPaymentsStudentPicker";
import { StudentPaymentsPwaHero } from "@/components/pwa/molecules/StudentPaymentsPwaHero";
import { buildFamilyPaymentsSummary } from "@/lib/billing/buildFamilyPaymentsSummary";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: mobile payment summaries do not say "settled" while a price is pending.

const labels = { included: "Included", pricePending: "Price pending" };
const rows = [bundleRowFixture("a", [[1, "needs_review"]])];
const child = (studentId: string) => ({ studentId, displayName: studentId, financialAccessActive: true });

function picker(ids: string[]) {
  return (
    <BundleMonthLabelsProvider labels={labels}>
      <ParentPaymentsStudentPicker
        locale="en"
        pickerLabel="Student"
        options={ids.map(child)}
        selectedStudentId="Ana"
        familySummary={buildFamilyPaymentsSummary(
          ids.map((id) => ({ ...child(id), invoices: [], monthlyView: { todayYear: 2027, todayMonth: 1, rows } })),
        )}
        pwaLabels={dictEn.dashboard.parent.paymentsPwa}
        onChange={() => {}}
      />
    </BundleMonthLabelsProvider>
  );
}

describe("pending price in mobile summaries", () => {
  it("shows the pending price for one student", () => {
    render(picker(["Ana"]));
    expect(screen.getByText("Ana — Price pending")).toBeTruthy();
  });

  it("shows the pending price in each option", () => {
    render(picker(["Ana", "Leo"]));
    expect(screen.getByRole("option", { name: "Leo — Price pending" })).toBeTruthy();
  });

  it("replaces the settled banner", () => {
    render(
      <BundleMonthLabelsProvider labels={labels}>
        <StudentPaymentsPwaHero locale="en" labels={dictEn.dashboard.student.paymentsPwa} year={2027} totalDebt={0} isSettled rows={rows} />
      </BundleMonthLabelsProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Price pending");
  });
});
