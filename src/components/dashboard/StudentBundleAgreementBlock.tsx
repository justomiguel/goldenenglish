import { assertAdmin } from "@/lib/dashboard/assertAdmin";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { loadStudentBundleAgreementPanel } from "@/lib/billing/bundlePricing/server/loadStudentBundleAgreementPanel";
import { StudentBundleAgreementLoadError } from "@/components/dashboard/StudentBundleAgreementLoadError";
import { StudentBundleAgreementPanel } from "@/components/dashboard/StudentBundleAgreementPanel";
import { logServerException } from "@/lib/logging/serverActionLog";
import type { StudentBundleAgreementLoad } from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";
import type { Dictionary, Locale } from "@/types/i18n";

export async function StudentBundleAgreementBlock({
  locale,
  studentId,
}: {
  locale: string;
  studentId: string;
}) {
  let loaded: StudentBundleAgreementLoad;
  let dict: Dictionary;
  try {
    await assertAdmin();
    loaded = await loadStudentBundleAgreementPanel(studentId);
    if (loaded.kind === "hidden") return null;
    dict = await getDictionary(locale);
  } catch (err) {
    logServerException("StudentBundleAgreementBlock", err, { studentId });
    return null;
  }
  if (loaded.kind === "error") {
    return <StudentBundleAgreementLoadError code={loaded.code} errors={dict.bundlePricing.errors} />;
  }
  return (
    <StudentBundleAgreementPanel
      locale={locale as Locale}
      studentId={studentId}
      data={loaded.data}
      copy={dict.bundlePricing.agreement}
      shared={dict.bundlePricing.shared}
      errors={dict.bundlePricing.errors}
    />
  );
}
