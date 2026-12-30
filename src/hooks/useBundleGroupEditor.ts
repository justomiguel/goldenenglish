"use client";

import { useState } from "react";
import {
  deleteBundleGroupAction,
  saveBundleGroupAction,
} from "@/app/[locale]/dashboard/admin/academic/bundlePlanActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { BundleCountUnit, BundleGroupRole, BundlePriceGroup, BundleTier } from "@/types/bundlePricing";

export type BundleGroupDraft = {
  id: string | null;
  name: string;
  description: string;
  role: BundleGroupRole;
  unit: BundleCountUnit;
  tiers: BundleTier[];
  addonAmount: string;
  reviewWithOtherPrograms: boolean;
};

const emptyDraft = (): BundleGroupDraft => ({
  id: null,
  name: "",
  description: "",
  role: "addon",
  unit: "weekly_slot",
  tiers: [{ units: 1, amount: 0 }],
  addonAmount: "",
  reviewWithOtherPrograms: false,
});

export function useBundleGroupEditor({ locale, cohortId }: { locale: string; cohortId: string }) {
  const mutation = useBundleMutation("bundle.groupEditor");
  const [draft, setDraft] = useState<BundleGroupDraft | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BundlePriceGroup | null>(null);

  function startCreate() {
    mutation.reset();
    setDraft(emptyDraft());
  }

  function startEdit(group: BundlePriceGroup) {
    mutation.reset();
    setDraft({
      ...group,
      description: group.description ?? "",
      addonAmount: group.addonAmount == null ? "" : String(group.addonAmount),
    });
  }

  async function save() {
    if (!draft) return;
    const hasAddon = draft.role === "addon" && draft.addonAmount !== "";
    const ok = await mutation.save(() =>
      saveBundleGroupAction({
        ...draft,
        locale,
        cohortId,
        description: draft.description || null,
        addonAmount: hasAddon ? Number(draft.addonAmount) : null,
      }),
    );
    if (ok) setDraft(null);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const groupId = pendingDelete.id;
    const ok = await mutation.save(() => deleteBundleGroupAction({ locale, cohortId, groupId }));
    // Close on failure too, so the error behind the dialog is visible.
    setPendingDelete(null);
    if (ok && draft?.id === groupId) setDraft(null);
  }

  return {
    draft,
    setDraft,
    pendingDelete,
    setPendingDelete,
    error: mutation.error,
    busy: mutation.busy,
    startCreate,
    startEdit,
    save,
    confirmDelete,
  };
}
