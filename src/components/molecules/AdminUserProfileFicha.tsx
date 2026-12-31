"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePersistentPageTab } from "@/hooks/usePersistentPageTab";
import { useAdminStudentCohortSelection } from "@/hooks/useAdminStudentCohortSelection";
import type { Dictionary, Locale } from "@/types/i18n";
import type { FileUploadProgressLabels } from "@/types/fileUploadProgressLabels";
import type { AdminUserDetailVM } from "@/lib/dashboard/adminUserDetailVM";
import type { AdminStudentBillingTabData } from "@/types/adminStudentBilling";
import { AdminUserIdentityHero } from "@/components/molecules/AdminUserIdentityHero";
import {
  AdminUserProfileTabButton,
  type AdminUserProfileTabId,
} from "@/components/molecules/AdminUserProfileTabButton";
import {
  AdminUserAcademicPanel,
  AdminUserFamilyPanel,
  AdminUserPaymentsPanel,
  AdminUserSecurityPanel,
  AdminUserSummaryPanel,
} from "@/components/molecules/AdminUserProfileTabPanels";
import { AdminUserCarePanel } from "@/components/molecules/AdminUserCarePanel";
import { AdminUserHistoryPanel } from "@/components/molecules/AdminUserHistoryPanel";
import { buildAdminUserProfileTabs } from "@/components/molecules/buildAdminUserProfileTabs";
import type { StudentCareNotes } from "@/lib/students/care/loadStudentCareNotes";
import type { AcademicProfileCardField } from "@/lib/academic-profile/academicProfileCard";
import type { ReactNode } from "react";
import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import {
  ADMIN_TOUR_ANCHORS,
  ADMIN_TUTORIAL_ACTIVATE_SECURITY_TAB_EVENT,
} from "@/lib/admin-tutorials/selectors";

type UserLabels = Dictionary["admin"]["users"];
type BillingLabels = Dictionary["admin"]["billing"];
type TabId = AdminUserProfileTabId;

const PROFILE_TABS: readonly TabId[] = ["summary", "academic", "payments", "family", "care", "history", "security"];

export interface AdminUserProfileFichaProps {
  locale: Locale;
  labels: UserLabels;
  billingLabels: BillingLabels;
  detail: AdminUserDetailVM;
  billing: AdminStudentBillingTabData | null;
  fileUploadProgress: FileUploadProgressLabels;
  /** `null` when the student has no care tab or the viewer may not read it. */
  care?: StudentCareNotes | null;
  academicFields?: AcademicProfileCardField[];
  agreement?: ReactNode;
  ficha?: ReactNode;
}

export function AdminUserProfileFicha({
  locale,
  labels,
  billingLabels,
  detail,
  billing,
  fileUploadProgress,
  care = null,
  academicFields = [],
  agreement = null,
  ficha = null,
}: AdminUserProfileFichaProps) {
  const editable = detail.viewerMayInlineEdit;
  const displayName =
    formatProfileNameSurnameFirst(detail.firstName, detail.lastName) || detail.emailDisplay;
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const { value: activeTab, setValue: setActiveTab } = usePersistentPageTab<TabId>({
    allowed: PROFILE_TABS,
    fallback: "summary",
  });
  const { options: cohortOptions, selectedCohortId, setSelectedCohortId } =
    useAdminStudentCohortSelection(detail.cohortEnrollments);

  const onFeedback = useCallback((text: string, ok: boolean) => {
    setToast({ text, ok });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const onSecurity = () => setActiveTab("security");
    window.addEventListener(ADMIN_TUTORIAL_ACTIVATE_SECURITY_TAB_EVENT, onSecurity);
    return () =>
      window.removeEventListener(ADMIN_TUTORIAL_ACTIVATE_SECURITY_TAB_EVENT, onSecurity);
  }, [setActiveTab]);

  const roleOptions = useMemo(
    () => [
      { value: "admin", label: labels.roleOptionAdmin },
      { value: "teacher", label: labels.roleOptionTeacher },
      { value: "student", label: labels.roleOptionStudent },
      { value: "parent", label: labels.roleOptionParent },
      { value: "assistant", label: labels.roleOptionAssistant },
    ],
    [labels],
  );
  const roleLabel = roleOptions.find((option) => option.value === detail.role)?.label ?? detail.role;
  const pendingSectionIds = new Set(
    (billing?.sectionBenefits ?? [])
      .filter((benefit) => !selectedCohortId || benefit.cohortId === selectedCohortId)
      .map((benefit) => benefit.sectionId),
  );
  const pendingPayments =
    billing?.payments.filter(
      (payment) =>
        payment.status === "pending" &&
        (selectedCohortId
          ? payment.section_id != null && pendingSectionIds.has(payment.section_id)
          : true),
    ).length ?? 0;
  const hasAnyEnrollment =
    (detail.cohortEnrollments?.length ?? 0) > 0 || Boolean(detail.currentCohortAssignment?.current);
  const paymentsDisabled = detail.role === "student" && !hasAnyEnrollment;
  const tabs = buildAdminUserProfileTabs({
    labels,
    detail,
    pendingPayments,
    paymentsDisabled,
    academicNeedsAttention: detail.role === "student" && paymentsDisabled,
  });
  const visibleActiveTab =
    activeTab === "payments" && paymentsDisabled ? "academic" : activeTab;

  const panel = (() => {
    if (visibleActiveTab === "summary") {
      return <AdminUserSummaryPanel locale={locale} detail={detail} labels={labels} editable={editable} onFeedback={onFeedback} />;
    }
    if (visibleActiveTab === "academic") {
      return (
        <AdminUserAcademicPanel
          locale={locale}
          detail={detail}
          labels={labels}
          editable={editable}
          roleLabel={roleLabel}
          roleOptions={roleOptions}
          onFeedback={onFeedback}
          academicFields={academicFields}
          selectedCohortId={selectedCohortId}
          onCohortChange={setSelectedCohortId}
        />
      );
    }
    if (visibleActiveTab === "payments" && billing) {
      return (
        <AdminUserPaymentsPanel
          locale={locale}
          detail={detail}
          billing={billing}
          billingLabels={billingLabels}
          studentName={displayName}
          cohortOptions={cohortOptions}
          selectedCohortId={selectedCohortId}
          onCohortChange={setSelectedCohortId}
          agreement={agreement}
        />
      );
    }
    if (visibleActiveTab === "family") {
      return <AdminUserFamilyPanel locale={locale} detail={detail} labels={labels} billingLabels={billingLabels} editable={editable} onFeedback={onFeedback} />;
    }
    if (visibleActiveTab === "care") {
      return (
        <div className="space-y-8">
          <AdminUserCarePanel locale={locale} userId={detail.userId} labels={labels} editable={editable} care={care} onFeedback={onFeedback} />
          {ficha}
        </div>
      );
    }
    if (visibleActiveTab === "history") {
      return <AdminUserHistoryPanel detail={detail} labels={labels} />;
    }
    return <AdminUserSecurityPanel locale={locale} detail={detail} labels={labels} editable={editable} onFeedback={onFeedback} />;
  })();

  return (
    <div className="space-y-5">
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-[var(--layout-border-radius)] border px-4 py-3 text-sm ${
            toast.ok
              ? "border-[var(--color-primary)]/40 bg-[var(--color-muted)]/40 text-[var(--color-foreground)]"
              : "border-[var(--color-error)]/50 bg-[var(--color-muted)]/30 text-[var(--color-error)]"
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      <AdminUserIdentityHero
        locale={locale}
        detail={detail}
        labels={labels}
        fileUploadProgress={fileUploadProgress}
        displayName={displayName}
        roleLabel={roleLabel}
      />

      <section className="overflow-hidden rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
        <div
          role="tablist"
          aria-label={labels.detailTitle}
          className="overflow-x-auto border-b border-[var(--color-border)] bg-[var(--color-muted)]/25"
          data-tour={ADMIN_TOUR_ANCHORS.userDetailTabs}
        >
          <div className="flex min-w-max">
            {tabs.map((tab) => (
              <AdminUserProfileTabButton
                key={tab.id}
                active={visibleActiveTab === tab.id}
                badge={tab.badge}
                disabled={tab.disabled}
                icon={tab.icon}
                onClick={() => setActiveTab(tab.id)}
                tabId={tab.id}
                title={tab.title}
                tourId={tab.tourId}
              >
                {tab.label}
              </AdminUserProfileTabButton>
            ))}
          </div>
        </div>
        <div
          id="student-dossier-panel"
          role="tabpanel"
          aria-labelledby={`student-dossier-tab-${visibleActiveTab}`}
          className="bg-[var(--color-background)] p-3 sm:p-5"
          data-tour={
            visibleActiveTab === "security"
              ? ADMIN_TOUR_ANCHORS.userDetailSecurityPanel
              : ADMIN_TOUR_ANCHORS.userDetailWorkspace
          }
        >
          {panel}
        </div>
      </section>
    </div>
  );
}
