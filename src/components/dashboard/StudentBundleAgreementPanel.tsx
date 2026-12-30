"use client";

import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { StudentBundleAgreementSetForm } from "@/components/dashboard/StudentBundleAgreementSetForm";
import { useStudentBundleAgreement } from "@/hooks/useStudentBundleAgreement";
import type { BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import type { StudentBundleAgreementPanelData } from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";
import type { Dictionary, Locale } from "@/types/i18n";

type AgreementCopy = Dictionary["bundlePricing"]["agreement"];
type SharedCopy = Dictionary["bundlePricing"]["shared"];

export function StudentBundleAgreementPanel({
  locale,
  studentId,
  data,
  copy,
  shared,
  errors,
}: {
  locale: Locale;
  studentId: string;
  data: StudentBundleAgreementPanelData;
  copy: AgreementCopy;
  shared: SharedCopy;
  errors: BundleErrorCopy;
}) {
  const form = useStudentBundleAgreement({ locale, studentId, sets: data.sets });
  const savedLabel =
    form.savedKind === "remove" ? copy.removed : form.savedKind === "save" ? copy.saved : null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[var(--color-foreground)]">{copy.title}</h2>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">{copy.lead}</p>
      </div>
      {data.sets.map((set) => (
        <StudentBundleAgreementSetForm
          key={set.sectionKey}
          locale={locale}
          set={set}
          draft={form.drafts[set.sectionKey] ?? ""}
          busy={form.busy}
          confirmOpen={form.confirmKey === set.sectionKey}
          copy={copy}
          shared={shared}
          onDraft={(value) => form.setDraft(set.sectionKey, value)}
          onSave={() => void form.save(set.sectionKey)}
          onAskRemove={() => form.setConfirmKey(set.sectionKey)}
          onConfirmRemove={() => void form.remove(set.sectionKey)}
          onCancelRemove={() => form.setConfirmKey(null)}
        />
      ))}
      <BundleSetupFeedback
        error={form.error}
        errors={errors}
        savedLabel={form.saved ? savedLabel : null}
      />
    </section>
  );
}
