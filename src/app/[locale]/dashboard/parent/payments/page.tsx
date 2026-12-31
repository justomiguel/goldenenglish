import { Suspense } from "react";
import { buildPageMetadata } from "@/lib/metadata/buildPageMetadata";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { ParentPaymentsEntry } from "@/components/parent/ParentPaymentsEntry";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { bundleMonthLabelsFromDict } from "@/lib/billing/bundleMonthLabelsFromDict";
import { BillingPortalScreen } from "@/components/billing/BillingPortalScreen";
import { loadParentPaymentsPagePayload } from "@/lib/billing/loadParentPaymentsPagePayload";
import { submitTutorPaymentReceipt } from "@/app/[locale]/dashboard/parent/payments/actions";
import { submitTutorEnrollmentFeeReceipt } from "@/app/[locale]/dashboard/parent/payments/submitTutorEnrollmentFeeReceiptAction";
import { startTutorFlowMonthlyPayment } from "@/app/[locale]/dashboard/parent/payments/flowMonthlyPaymentActions";
import { startTutorMercadoPagoMonthlyPayment } from "@/app/[locale]/dashboard/parent/payments/mercadoPagoMonthlyPaymentActions";
import type { Locale } from "@/types/i18n";
import { requirePortalPageActor } from "@/lib/dashboard/requirePortalPageActor";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildPageMetadata(locale, (d) => d.dashboard.parentNav.payments);
}

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ studentId?: string }>;
}

export default async function ParentPaymentsPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { studentId: requestedStudentId } = await searchParams;
  const dict = await getDictionary(locale);
  const { supabase, viewerId } = await requirePortalPageActor(locale, "parent");

  const payload = await loadParentPaymentsPagePayload(
    supabase,
    viewerId,
    requestedStudentId ?? null,
  );

  const feesPanel = (
    <BillingPortalScreen
      locale={locale}
      viewer="parent"
      isMinorStudent={false}
      dict={dict.dashboard.portalBilling}
      fileUploadProgress={dict.common.fileUpload}
      invoices={payload.selectedInvoices}
    />
  );

  return (
    <BundleMonthLabelsProvider labels={bundleMonthLabelsFromDict(dict)}>
    <Suspense fallback={<div className="h-32 animate-pulse rounded bg-[var(--color-muted)]" aria-hidden />}>
      <ParentPaymentsEntry
        locale={locale as Locale}
        title={dict.dashboard.parent.paymentsTitle}
        lead={dict.dashboard.parent.paymentsLead}
        options={payload.options}
        selectedStudentId={payload.selectedStudentId}
        monthlyView={payload.monthlyView}
        familySummary={payload.familySummary}
        payments={payload.paymentRows}
        financialAccessRevoked={payload.accessRevoked}
        labels={dict.dashboard.parent}
        studentLabels={dict.dashboard.student}
        submitReceiptAction={submitTutorPaymentReceipt}
        submitEnrollmentFeeReceiptAction={submitTutorEnrollmentFeeReceipt}
        fileUploadProgress={dict.common.fileUpload}
        enabledOnlineGateways={payload.enabledOnlineGateways}
        startFlowMonthlyPaymentAction={
          payload.enabledOnlineGateways.includes("flow") ? startTutorFlowMonthlyPayment : undefined
        }
        startMercadoPagoMonthlyPaymentAction={
          payload.enabledOnlineGateways.includes("mercadopago")
            ? startTutorMercadoPagoMonthlyPayment
            : undefined
        }
        feesPanel={feesPanel}
        initialFocus={payload.initialFocus}
        bankTransferInstructions={payload.bankTransferInstructions}
        bankTransferAskInstitute={dict.common.bankTransferAskInstitute}
        shellOwnsFocus
        enableParentReview
      />
    </Suspense>
    </BundleMonthLabelsProvider>
  );
}
