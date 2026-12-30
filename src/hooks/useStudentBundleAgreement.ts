"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  removeStudentBundleAgreementAction,
  saveStudentBundleAgreementAction,
} from "@/app/[locale]/dashboard/admin/users/[userId]/billing/studentBundleAgreementActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { StudentBundleAgreementSetView } from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";

function initialDrafts(sets: StudentBundleAgreementSetView[]) {
  return Object.fromEntries(
    sets.map((set) => [set.sectionKey, set.agreedTotal == null ? "" : String(set.agreedTotal)]),
  );
}

export function useStudentBundleAgreement({
  locale,
  studentId,
  sets,
}: {
  locale: string;
  studentId: string;
  sets: StudentBundleAgreementSetView[];
}) {
  const router = useRouter();
  const mutation = useBundleMutation("bundle.studentAgreement");
  const [drafts, setDrafts] = useState(() => initialDrafts(sets));
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [savedKind, setSavedKind] = useState<"save" | "remove" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function setDraft(sectionKey: string, value: string) {
    setDrafts((current) => ({ ...current, [sectionKey]: value }));
  }

  async function run(
    action: () => Promise<{ ok: true } | { ok: false; code: string }>,
    kind: "save" | "remove",
  ) {
    let lastCode: string | null = null;
    setNotice(null);
    const ok = await mutation.save(async () => {
      const result = await action();
      lastCode = result.ok ? null : result.code;
      return result;
    });
    if (ok) {
      setSavedKind(kind);
      return true;
    }
    if (lastCode === "bundle_charges_not_updated") {
      setSavedKind(kind);
      setNotice(lastCode);
      router.refresh();
    }
    return false;
  }

  async function save(sectionKey: string) {
    await run(
      () =>
        saveStudentBundleAgreementAction({
          locale,
          studentId,
          sectionKey,
          total: drafts[sectionKey] ?? "",
        }),
      "save",
    );
  }

  async function remove(sectionKey: string) {
    await run(
      () => removeStudentBundleAgreementAction({ locale, studentId, sectionKey }),
      "remove",
    );
    setConfirmKey(null);
  }

  return {
    drafts,
    setDraft,
    confirmKey,
    setConfirmKey,
    savedKind,
    error: mutation.error,
    notice,
    saved: mutation.saved,
    busy: mutation.busy,
    save,
    remove,
  };
}
