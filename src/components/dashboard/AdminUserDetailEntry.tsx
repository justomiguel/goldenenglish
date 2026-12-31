"use client";

import type { Dictionary } from "@/types/i18n";
import type { Locale } from "@/types/i18n";
import type { FileUploadProgressLabels } from "@/types/fileUploadProgressLabels";
import type { AdminUserDetailVM } from "@/lib/dashboard/adminUserDetailVM";
import type { AdminStudentBillingTabData } from "@/types/adminStudentBilling";
import { useAppSurface } from "@/hooks/useAppSurface";
import { AdminUserDetailDesktop } from "@/components/desktop/organisms/AdminUserDetailDesktop";
import { AdminUserDetailPwa } from "@/components/pwa/organisms/AdminUserDetailPwa";
import type { StudentCareNotes } from "@/lib/students/care/loadStudentCareNotes";
import type { AcademicProfileCardField } from "@/lib/academic-profile/academicProfileCard";
import type { ReactNode } from "react";

type UserLabels = Dictionary["admin"]["users"];
type BillingLabels = Dictionary["admin"]["billing"];

export interface AdminUserDetailEntryProps {
  locale: Locale;
  labels: UserLabels;
  billingLabels: BillingLabels;
  detail: AdminUserDetailVM;
  billing: AdminStudentBillingTabData | null;
  fileUploadProgress: FileUploadProgressLabels;
  care?: StudentCareNotes | null;
  academicFields?: AcademicProfileCardField[];
  agreement?: ReactNode;
  /** Optional student ficha, shown under the care notes. */
  ficha?: ReactNode;
}

export function AdminUserDetailEntry({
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
}: AdminUserDetailEntryProps) {
  const surface = useAppSurface();

  if (surface === "web-desktop") {
    return (
      <AdminUserDetailDesktop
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

  return (
    <AdminUserDetailPwa
      surface={surface}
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
