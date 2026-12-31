// Subject: PWA student payments body shows the year hero and monthly strip.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { dictEn } from "@/test/dictEn";
import { StudentPaymentsPwaBody } from "@/components/student/StudentPaymentsPwaBody";

vi.mock("@/components/student/StudentMonthlyPaymentsStrip", () => ({
  StudentMonthlyPaymentsStrip: () => <div data-testid="payments-strip" />,
}));

vi.mock("@/components/molecules/PromotionApplyForm", () => ({
  PromotionApplyForm: () => <div data-testid="promo-apply" />,
}));

vi.mock("@/components/molecules/PromotionAppliedBadge", () => ({
  PromotionAppliedBadge: () => <div data-testid="promo-badge" />,
}));

vi.mock("@/components/pwa/molecules/StudentPaymentsPwaHero", () => ({
  StudentPaymentsPwaHero: () => <div data-testid="pwa-hero" />,
}));

describe("StudentPaymentsPwaBody", () => {
  it("shows the year hero and monthly strip when a monthly view exists", () => {
    render(
      <StudentPaymentsPwaBody
        locale="en"
        studentId="00000000-0000-0000-0000-000000000001"
        hasPromotionApplied={false}
        title="Payments"
        lead="Upload receipts"
        monthlyView={{ todayMonth: 1, todayYear: 2026, rows: [] }}
        labels={dictEn.dashboard.student}
        submitReceiptAction={vi.fn()}
        submitEnrollmentFeeReceiptAction={vi.fn()}
        fileUploadProgress={dictEn.common.fileUpload}
      />,
    );
    expect(screen.getByRole("heading", { name: "Payments" })).toBeInTheDocument();
    expect(screen.getByTestId("pwa-hero")).toBeInTheDocument();
    expect(screen.getByTestId("payments-strip")).toBeInTheDocument();
  });
});
