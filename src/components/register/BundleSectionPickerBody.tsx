"use client";

import { BundleSectionDateField } from "@/components/register/BundleSectionDateField";
import { BundleSectionDayList } from "@/components/register/BundleSectionDayList";
import { BundleSectionModeSwitch } from "@/components/register/BundleSectionModeSwitch";
import { BundleSectionNotesFields } from "@/components/register/BundleSectionNotesFields";
import type { BundleSectionPickerProps } from "@/components/register/bundleSectionPickerProps";

interface BundleSectionPickerBodyProps extends BundleSectionPickerProps {
  rowClassName: string;
}

/** Fields that both surfaces share. */
export function BundleSectionPickerBody({
  locale,
  context,
  picker,
  existingStudent,
  rowClassName,
}: BundleSectionPickerBodyProps) {
  const copy = context.copy.picker;
  const { data, handlers } = picker;
  const dropIn = data.mode === "drop_in";
  return (
    <div className="min-w-0 space-y-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{copy.title}</h2>
        <p className="text-sm text-[var(--color-muted-foreground)]">{dropIn ? copy.leadDropIn : copy.lead}</p>
        {existingStudent && !dropIn ? (
          <p className="text-sm text-[var(--color-foreground)]" role="note">
            {copy.existingStudentNote}
          </p>
        ) : null}
      </div>
      {data.dropInAvailable ? (
        <BundleSectionModeSwitch copy={copy} mode={data.mode} onModeChange={handlers.setMode} />
      ) : null}
      <BundleSectionDayList
        groups={data.groups}
        inputType={dropIn ? "radio" : "checkbox"}
        rowClassName={rowClassName}
        onToggle={handlers.toggle}
      />
      {dropIn && data.usesPlan ? (
        <BundleSectionDateField
          locale={locale}
          copy={copy}
          dates={data.dates}
          classDate={data.classDate}
          onClassDateChange={handlers.setClassDate}
        />
      ) : null}
      {data.usesPlan ? (
        <BundleSectionNotesFields
          copy={copy}
          notes={data.notes}
          onNotesChange={handlers.setNotes}
          discountRequested={data.discountRequested}
          onDiscountChange={handlers.setDiscount}
          allowDiscountRequest={data.allowDiscountRequest}
        />
      ) : null}
    </div>
  );
}
