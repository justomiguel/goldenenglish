// Subject: monthly receipt upload shows bank text or the ask-institute legend.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { StudentMonthlyPaymentReceiptUploadForm } from "@/components/student/StudentMonthlyPaymentReceiptUploadForm";
import { dictEn } from "@/test/dictEn";

const paymentLabels = dictEn.dashboard.student;

function renderForm(bankTransferInstructions: string | null) {
  render(
    <StudentMonthlyPaymentReceiptUploadForm
      locale="en"
      studentId="stu-1"
      sectionId="sec-1"
      month={5}
      year={2026}
      expected={100}
      monthlyLabels={paymentLabels.monthly}
      paymentLabels={paymentLabels}
      fileUploadProgress={dictEn.common.fileUpload}
      busy={false}
      onlineBusy={false}
      showOnlinePay={false}
      enabledOnlineGateways={[]}
      feedbackMessage={null}
      bankTransferInstructions={bankTransferInstructions}
      bankTransferAskInstitute={dictEn.common.bankTransferAskInstitute}
      onSubmit={vi.fn()}
      onOnlinePay={vi.fn()}
    />,
  );
}

describe("StudentMonthlyPaymentReceiptUploadForm", () => {
  it("shows saved bank text when instructions exist", () => {
    renderForm("Bank 123");
    expect(screen.getByText("Bank 123")).toBeInTheDocument();
    expect(screen.queryByText(dictEn.common.bankTransferAskInstitute)).not.toBeInTheDocument();
  });

  it("shows the ask-institute legend when bank text is empty", () => {
    renderForm(null);
    expect(screen.getByText(dictEn.common.bankTransferAskInstitute)).toBeInTheDocument();
  });
});
