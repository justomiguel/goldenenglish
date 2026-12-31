"use client";

import { PromotionAppliedBadge } from "@/components/molecules/PromotionAppliedBadge";
import { PromotionApplyForm } from "@/components/molecules/PromotionApplyForm";
import { StudentMonthlyPaymentsStrip } from "@/components/student/StudentMonthlyPaymentsStrip";
import type {
  SubmitMonthlyReceiptAction,
  StartOnlineMonthlyPaymentClientAction,
} from "@/components/student/StudentMonthlyPaymentFocus";
import type { PaymentGatewayProvider } from "@/types/paymentGateway";
import type { SubmitEnrollmentFeeReceiptAction } from "@/components/molecules/StudentEnrollmentFeeUpload";
import { StudentPaymentsPwaHero } from "@/components/pwa/molecules/StudentPaymentsPwaHero";
import type { Dictionary } from "@/types/i18n";
import type { Locale } from "@/types/i18n";
import type { FileUploadProgressLabels } from "@/types/fileUploadProgressLabels";
import type { StudentMonthlyPaymentsView } from "@/types/studentMonthlyPayments";
import { buildStudentPaymentsYearSummary } from "@/lib/billing/buildStudentPaymentsYearSummary";

type StudentLabels = Dictionary["dashboard"]["student"];

export interface StudentPaymentsPwaBodyProps {
  locale: Locale;
  studentId: string;
  hasPromotionApplied: boolean;
  title: string;
  lead: string;
  monthlyView: StudentMonthlyPaymentsView | null;
  labels: StudentLabels;
  submitReceiptAction: SubmitMonthlyReceiptAction;
  submitEnrollmentFeeReceiptAction: SubmitEnrollmentFeeReceiptAction;
  startFlowMonthlyPaymentAction?: StartOnlineMonthlyPaymentClientAction;
  startMercadoPagoMonthlyPaymentAction?: StartOnlineMonthlyPaymentClientAction;
  enabledOnlineGateways?: PaymentGatewayProvider[];
  fileUploadProgress: FileUploadProgressLabels;
  bankTransferInstructions?: string | null;
  bankTransferAskInstitute?: string;
}

export function StudentPaymentsPwaBody({
  locale,
  studentId,
  hasPromotionApplied,
  title,
  lead,
  monthlyView,
  labels,
  submitReceiptAction,
  submitEnrollmentFeeReceiptAction,
  startFlowMonthlyPaymentAction,
  startMercadoPagoMonthlyPaymentAction,
  enabledOnlineGateways = [],
  fileUploadProgress,
  bankTransferInstructions = null,
  bankTransferAskInstitute,
}: StudentPaymentsPwaBodyProps) {
  const summary = monthlyView ? buildStudentPaymentsYearSummary(monthlyView) : null;
  return (
    <>
      <h1 className="font-display text-2xl font-bold text-[var(--color-secondary)]">{title}</h1>
      <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">{lead}</p>
      {hasPromotionApplied ? <PromotionAppliedBadge label={labels.promoBadge} /> : null}
      <PromotionApplyForm
        locale={locale}
        studentId={studentId}
        labels={{
          promoTitle: labels.promoTitle,
          promoLead: labels.promoLead,
          promoPlaceholder: labels.promoPlaceholder,
          promoApply: labels.promoApply,
          promoSuccess: labels.promoSuccess,
          promoError: labels.promoError,
        }}
      />
      {monthlyView && summary ? (
        <>
          <StudentPaymentsPwaHero
            locale={locale}
            labels={labels.paymentsPwa}
            year={summary.year}
            totalDebt={summary.totalDebt}
            isSettled={summary.totalDebt <= 0}
            rows={monthlyView.rows}
          />
          <StudentMonthlyPaymentsStrip
            locale={locale}
            studentId={studentId}
            view={monthlyView}
            labels={labels.monthly}
            paymentLabels={labels}
            submitAction={submitReceiptAction}
            submitEnrollmentFeeReceiptAction={submitEnrollmentFeeReceiptAction}
            receiptExpectedUsesFullMonth
            fileUploadProgress={fileUploadProgress}
            startFlowMonthlyPaymentAction={startFlowMonthlyPaymentAction}
            startMercadoPagoMonthlyPaymentAction={startMercadoPagoMonthlyPaymentAction}
            enabledOnlineGateways={enabledOnlineGateways}
            bankTransferInstructions={bankTransferInstructions}
            bankTransferAskInstitute={bankTransferAskInstitute}
            hideNonBillableMonths
            pwaSectionAccordion
            gridLegendLabels={labels.paymentsPwa.legend}
            pwaSectionLabels={{
              expandSection: labels.paymentsPwa.expandSection,
              collapseSection: labels.paymentsPwa.collapseSection,
              monthsToPayTitle: labels.paymentsPwa.monthsToPayTitle,
              monthDetailHint: labels.paymentsPwa.monthDetailHint,
              enrollmentFeeChipLabel: labels.paymentsPwa.enrollmentFeeChipLabel,
              detailPanelTitle: labels.paymentsPwa.detailPanelTitle,
            }}
          />
        </>
      ) : null}
    </>
  );
}
