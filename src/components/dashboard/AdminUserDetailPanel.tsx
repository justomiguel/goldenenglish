"use client";

import type { Dictionary } from "@/types/i18n";
import type { Locale } from "@/types/i18n";
import type { FileUploadProgressLabels } from "@/types/fileUploadProgressLabels";
import type { AdminUserDetailVM } from "@/lib/dashboard/adminUserDetailVM";
import type { AdminStudentBillingTabData } from "@/types/adminStudentBilling";
import { AdminUserProfileFicha } from "@/components/molecules/AdminUserProfileFicha";
import type { StudentCareNotes } from "@/lib/students/care/loadStudentCareNotes";
import type { AcademicProfileCardField } from "@/lib/academic-profile/academicProfileCard";
import type { ReactNode } from "react";

type UserLabels = Dictionary["admin"]["users"];
type BillingLabels = Dictionary["admin"]["billing"];

export interface AdminUserDetailPanelProps {
  locale: Locale;
  detail: AdminUserDetailVM;
  labels: UserLabels;
  billingLabels: BillingLabels;
  billing: AdminStudentBillingTabData | null;
  fileUploadProgress: FileUploadProgressLabels;
  care?: StudentCareNotes | null;
  academicFields?: AcademicProfileCardField[];
  agreement?: ReactNode;
  ficha?: ReactNode;
}

export function AdminUserDetailPanel({
  locale,
  detail,
  labels,
  billingLabels,
  billing,
  fileUploadProgress,
  care = null,
  academicFields = [],
  agreement = null,
  ficha = null,
}: AdminUserDetailPanelProps) {
  return (
    <AdminUserProfileFicha
      locale={locale}
      labels={labels}
      billingLabels={billingLabels}
      detail={detail}
      billing={billing}
      fileUploadProgress={fileUploadProgress}
      care={care}
      academicFields={academicFields}
      agreement={agreement}
      ficha={ficha}
    />
  );
}
