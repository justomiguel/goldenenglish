"use client";

import { SurfaceMountGate } from "@/components/molecules/SurfaceMountGate";
import { PwaPageShell } from "@/components/pwa/molecules/PwaPageShell";
import { PromotionAppliedBadge } from "@/components/molecules/PromotionAppliedBadge";
import { PromotionApplyForm } from "@/components/molecules/PromotionApplyForm";
import { StudentMonthlyPaymentsStrip } from "@/components/student/StudentMonthlyPaymentsStrip";
import { StudentPaymentsScreenTabs } from "@/components/student/StudentPaymentsScreenTabs";
import type {
  SubmitMonthlyReceiptAction,
  StartOnlineMonthlyPaymentClientAction,
} from "@/components/student/StudentMonthlyPaymentFocus";
import type { PaymentGatewayProvider } from "@/types/paymentGateway";
import type { SubmitEnrollmentFeeReceiptAction } from "@/components/molecules/StudentEnrollmentFeeUpload";
import { StudentPaymentsYearSummary } from "@/components/student/StudentPaymentsYearSummary";
import { StudentPaymentsPwaHero } from "@/components/pwa/molecules/StudentPaymentsPwaHero";
import {
  StudentPaymentsHistory,
  type StudentPaymentRow,
} from "@/components/student/StudentPaymentsHistory";
import type { AppSurface } from "@/hooks/useAppSurface";
import type { Dictionary } from "@/types/i18n";
import type { Locale } from "@/types/i18n";
import type { FileUploadProgressLabels } from "@/types/fileUploadProgressLabels";
import type { StudentMonthlyPaymentsView } from "@/types/studentMonthlyPayments";
import { buildStudentPaymentsYearSummary } from "@/lib/billing/buildStudentPaymentsYearSummary";

type StudentLabels = Dictionary["dashboard"]["student"];

function StudentPaymentsSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden>
      <div className="h-10 max-w-md rounded bg-[var(--color-muted)]" />
      <div className="h-40 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-muted)]" />
    </div>
  );
}

export interface StudentPaymentsEntryProps {
  locale: Locale;
  studentId: string;
  hasPromotionApplied: boolean;
  title: string;
  lead: string;
  payments: StudentPaymentRow[];
  monthlyView: StudentMonthlyPaymentsView | null;
  labels: StudentLabels;
  /** When set, payment forms are hidden (minor with a responsible tutor). */
  paymentsBlockedMessage?: string;
  /**
   * Server action that uploads a monthly receipt for `studentId`. Decoupled so the same
   * entry can be reused by tutors (`submitTutorPaymentReceipt`) without forking
   * the strip or focus components.
   */
  submitReceiptAction: SubmitMonthlyReceiptAction;
  /** Server action that uploads an enrollment fee receipt for `studentId`. */
  submitEnrollmentFeeReceiptAction: SubmitEnrollmentFeeReceiptAction;
  /** Server action to start Flow.cl checkout for monthly tuition. */
  startFlowMonthlyPaymentAction?: StartOnlineMonthlyPaymentClientAction;
  /** Server action to start MercadoPago Checkout Pro for monthly tuition. */
  startMercadoPagoMonthlyPaymentAction?: StartOnlineMonthlyPaymentClientAction;
  /** Online gateways enabled for the tenant billing currency. */
  enabledOnlineGateways?: PaymentGatewayProvider[];
  fileUploadProgress: FileUploadProgressLabels;
  bankTransferInstructions?: string | null;
}

export function StudentPaymentsEntry({
  locale,
  studentId,
  hasPromotionApplied,
  title,
  lead,
  payments,
  monthlyView,
  labels,
  paymentsBlockedMessage,
  startFlowMonthlyPaymentAction,
  startMercadoPagoMonthlyPaymentAction,
  enabledOnlineGateways = [],
  bankTransferInstructions = null,
  ...rest
}: StudentPaymentsEntryProps) {
  if (paymentsBlockedMessage) {
    const blockedBody = (
      <>
        <h1 className="font-display text-3xl font-bold text-[var(--color-secondary)]">{title}</h1>
        <p className="mt-2 text-[var(--color-muted-foreground)]">{lead}</p>
        <div
          className="mt-10 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-6 py-12 text-center shadow-[var(--shadow-card)]"
          role="status"
        >
          <p className="text-base text-[var(--color-foreground)]">{paymentsBlockedMessage}</p>
        </div>
      </>
    );
    return (
      <SurfaceMountGate
        skeleton={<StudentPaymentsSkeleton />}
        desktop={<div>{blockedBody}</div>}
        narrow={(surface: Extract<AppSurface, "web-mobile" | "pwa-mobile">) => (
          <PwaPageShell surface={surface}>
            <div className="min-h-dvh bg-[var(--color-muted)] px-3 pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] pt-[max(0.75rem,env(safe-area-inset-top,0px))]">
              <div className="mx-auto max-w-[var(--layout-max-width)] space-y-4 py-2">{blockedBody}</div>
            </div>
          </PwaPageShell>
        )}
      />
    );
  }

  const { submitReceiptAction, submitEnrollmentFeeReceiptAction, fileUploadProgress } = rest;

  const body = (
    <>
      <h1 className="font-display text-3xl font-bold text-[var(--color-secondary)]">{title}</h1>
      <p className="mt-2 text-[var(--color-muted-foreground)]">{lead}</p>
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
      {monthlyView ? (
        <StudentPaymentsScreenTabs
          ariaLabel={labels.paymentsScreenTabsAria}
          overviewTabLabel={labels.paymentsTabOverview}
          historyTabLabel={labels.paymentsHistory}
          overview={
            <>
              <StudentPaymentsYearSummary
                locale={locale}
                summary={buildStudentPaymentsYearSummary(monthlyView)}
                labels={labels.monthly.summary}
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
              />
            </>
          }
          history={<StudentPaymentsHistory rows={payments} labels={labels} locale={locale} />}
        />
      ) : (
        <>
          <h2 className="mt-10 font-display text-xl font-semibold text-[var(--color-primary)]">
            {labels.paymentsHistory}
          </h2>
          <StudentPaymentsHistory rows={payments} labels={labels} locale={locale} />
        </>
      )}
    </>
  );

  return (
    <SurfaceMountGate
      skeleton={<StudentPaymentsSkeleton />}
      desktop={<div>{body}</div>}
      narrow={(surface: Extract<AppSurface, "web-mobile" | "pwa-mobile">) => {
        const summary = monthlyView ? buildStudentPaymentsYearSummary(monthlyView) : null;
        const pwaBody = (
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
        return (
          <PwaPageShell surface={surface}>
            <div className="min-h-dvh bg-[var(--color-muted)] px-3 pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] pt-[max(0.75rem,env(safe-area-inset-top,0px))]">
              <div className="mx-auto max-w-[var(--layout-max-width)] space-y-4 py-2">{pwaBody}</div>
            </div>
          </PwaPageShell>
        );
      }}
    />
  );
}
