"use client";

import { useState } from "react";
import { Modal } from "@/components/atoms/Modal";
import { BundleSectionPickerBody } from "@/components/register/BundleSectionPickerBody";
import { BundleSectionPwaBar } from "@/components/register/BundleSectionPwaBar";
import { BundleSectionSummary } from "@/components/register/BundleSectionSummary";
import type { BundleSectionPickerProps } from "@/components/register/bundleSectionPickerProps";

export function BundleSectionPickerPwa(props: BundleSectionPickerProps) {
  const { locale, context, picker } = props;
  const [open, setOpen] = useState(false);
  const { preview, count } = picker.data;
  const summary = (
    <BundleSectionSummary locale={locale} copy={context.copy} contact={context.contact} preview={preview} />
  );
  return (
    <div className="space-y-5">
      <BundleSectionPickerBody {...props} rowClassName="min-h-14 py-3" />
      {preview.kind === "error" ? summary : null}
      <BundleSectionPwaBar
        locale={locale}
        copy={context.copy}
        preview={preview}
        count={count}
        onOpenDetails={() => setOpen(true)}
      />
      <Modal
        open={open}
        onOpenChange={setOpen}
        titleId="bundle-pwa-summary-title"
        title={context.copy.picker.summaryTitle}
        closeLabel={context.copy.picker.closeSheet}
      >
        {open ? <div className="pb-[env(safe-area-inset-bottom)]">{summary}</div> : null}
      </Modal>
    </div>
  );
}
