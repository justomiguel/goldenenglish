import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { loadAdminUserDetail } from "@/lib/dashboard/loadAdminUserDetail";
import { loadAdminStudentBillingTabData } from "@/lib/dashboard/loadAdminStudentBillingTabData";
import { createClient } from "@/lib/supabase/server";
import { AdminUserDetailEntry } from "@/components/dashboard/AdminUserDetailEntry";
import { StudentBundleAgreementBlock } from "@/components/dashboard/StudentBundleAgreementBlock";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { bundleMonthLabelsFromDict } from "@/lib/billing/bundleMonthLabelsFromDict";
import { loadStudentFichaPanelProps } from "@/lib/students/ficha/loadStudentFichaPanelProps";
import { StudentFichaPanel } from "@/components/dashboard/StudentFichaPanel";
import { loadStudentCareNotes } from "@/lib/students/care/loadStudentCareNotes";
import type { Locale } from "@/types/i18n";
import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import { loadAcademicProfileForStudent } from "@/lib/academic-profile/loadAcademicProfileForStudent";

interface PageProps {
  params: Promise<{ locale: string; userId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, userId } = await params;
  const dict = await getDictionary(locale);
  const empty = dict.common.emptyValue;
  const idOk = z.string().uuid().safeParse(userId).success;
  if (!idOk) {
    return { title: dict.admin.users.detailTitle, robots: { index: false, follow: false } };
  }
  const detail = await loadAdminUserDetail(userId, locale, empty, false, false);
  if (!detail) {
    return { title: dict.admin.users.detailTitle, robots: { index: false, follow: false } };
  }
  const name = formatProfileNameSurnameFirst(detail.firstName, detail.lastName);
  return {
    title: `${name} — ${dict.admin.users.detailTitle}`,
    robots: { index: false, follow: false },
  };
}

export default async function AdminUserDetailPage({ params }: PageProps) {
  const { locale, userId } = await params;
  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const {
    data: { user: sessionUser },
  } = await supabase.auth.getUser();
  let viewerMayInlineEdit = false;
  if (sessionUser?.id) {
    const { data: viewerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", sessionUser.id)
      .maybeSingle();
    viewerMayInlineEdit = viewerProfile?.role === "admin";
  }
  const detail = await loadAdminUserDetail(userId, locale, dict.common.emptyValue, viewerMayInlineEdit);
  if (!detail) notFound();

  const billing = detail.role === "student"
    ? await loadAdminStudentBillingTabData(supabase, userId)
    : null;

  // The note text never rides along with the rest of the detail: it comes from
  // the one authorized door, and stays null when the viewer is not entitled.
  let care = null;
  if (detail.role === "student" && sessionUser?.id) {
    const result = await loadStudentCareNotes(sessionUser.id, userId);
    care = result.ok ? result.notes : null;
  }

  const studentFicha =
    detail.role === "student" && sessionUser?.id
      ? await loadStudentFichaPanelProps({
          viewerId: sessionUser.id,
          studentId: userId,
          locale,
          dict,
        })
      : null;

  const academicFields = detail.role === "student"
    ? await loadAcademicProfileForStudent(supabase, userId)
    : [];

  return (
    <BundleMonthLabelsProvider labels={bundleMonthLabelsFromDict(dict)}>
    <AdminUserDetailEntry
      locale={locale as Locale}
      labels={dict.admin.users}
      billingLabels={dict.admin.billing}
      detail={detail}
      billing={billing}
      fileUploadProgress={dict.common.fileUpload}
      care={care}
      academicFields={academicFields}
      ficha={studentFicha ? <StudentFichaPanel {...studentFicha} /> : null}
      agreement={
        detail.role === "student" ? (
          <StudentBundleAgreementBlock locale={locale} studentId={userId} />
        ) : null
      }
    />
    </BundleMonthLabelsProvider>
  );
}
