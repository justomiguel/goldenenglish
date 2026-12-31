"use client";

import { useRef } from "react";
import { FolderOpen, Upload } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { InlineUploadProgressBar } from "@/components/molecules/InlineUploadProgressBar";
import { RegistrationMatriculaPayLeave } from "@/components/register/RegistrationMatriculaPayLeave";
import type { RegistrationMatriculaPayActionLabels } from "@/components/register/RegistrationMatriculaPayActions";
import { EVENT_TRANSFER_RECEIPT_ACCEPT } from "@/lib/events/eventTransferReceiptLimits";

const btnClass =
  "inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-primary-foreground)] disabled:opacity-60";

export function RegistrationEnrollmentPayTransferPanel({
  transferInstructions,
  labels,
  pending,
  receiptBusy,
  receiptOk,
  fileName,
  homeHref,
  leavingLabel,
  onFile,
  onReceipt,
}: {
  transferInstructions: string;
  labels: RegistrationMatriculaPayActionLabels;
  pending: boolean;
  receiptBusy: boolean;
  receiptOk: boolean;
  fileName: string;
  homeHref?: string;
  leavingLabel?: string;
  onFile: (file: File | null) => void;
  onReceipt: (data: FormData) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const where = labels.transferWhere ?? labels.transfer;
  const bankBody = transferInstructions.trim() || labels.transferAskInstitute || "";
  return (
    <form
      className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onReceipt(new FormData(event.currentTarget));
      }}
    >
      <p className="font-medium">{labels.transfer}</p>
      <p className="text-sm font-medium">{where}</p>
      <p className="whitespace-pre-wrap text-sm text-[var(--color-muted-foreground)]">
        {bankBody}
      </p>
      {receiptOk ? (
        <>
          <p className="text-sm" role="status">
            {labels.receiptOk}
          </p>
          {homeHref && leavingLabel ? (
            <RegistrationMatriculaPayLeave href={homeHref} label={leavingLabel} />
          ) : null}
        </>
      ) : (
        <>
          <p className="text-sm">{labels.transferHint}</p>
          <input
            ref={fileRef}
            type="file"
            name="receipt"
            accept={EVENT_TRANSFER_RECEIPT_ACCEPT}
            className="sr-only"
            aria-label={labels.chooseFile ?? labels.uploadChoice}
            onChange={(event) => onFile(event.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full"
            onClick={() => fileRef.current?.click()}
          >
            <FolderOpen className="h-4 w-4" aria-hidden />
            {labels.chooseFile ?? labels.uploadChoice}
          </Button>
          {fileName ? <p className="text-sm">{fileName}</p> : null}
          {receiptBusy ? <InlineUploadProgressBar label={labels.uploadButton} indeterminate /> : null}
          <button type="submit" className={btnClass} disabled={pending || !fileName}>
            <Upload className="h-4 w-4" aria-hidden />
            {labels.uploadButton}
          </button>
        </>
      )}
    </form>
  );
}
