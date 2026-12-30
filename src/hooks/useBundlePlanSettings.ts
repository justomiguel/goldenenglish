"use client";

import { useState } from "react";
import { saveBundlePlanSettingsAction } from "@/app/[locale]/dashboard/admin/academic/bundlePlanActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { BundlePlan } from "@/types/bundlePricing";

export function useBundlePlanSettings({
  locale,
  cohortId,
  plan,
}: {
  locale: string;
  cohortId: string;
  plan: BundlePlan;
}) {
  const mutation = useBundleMutation("bundle.savePlanSettings");
  const [isActive, setIsActive] = useState(plan.isActive);
  const [dropInAmount, setDropInAmount] = useState(
    plan.dropInAmount == null ? "" : String(plan.dropInAmount),
  );
  const [allowDiscountRequest, setAllowDiscountRequest] = useState(plan.allowDiscountRequest);

  async function save() {
    await mutation.save(() =>
      saveBundlePlanSettingsAction({ locale, cohortId, isActive, dropInAmount, allowDiscountRequest }),
    );
  }

  return {
    isActive,
    setIsActive,
    dropInAmount,
    setDropInAmount,
    allowDiscountRequest,
    setAllowDiscountRequest,
    error: mutation.error,
    saved: mutation.saved,
    busy: mutation.busy,
    save,
  };
}
