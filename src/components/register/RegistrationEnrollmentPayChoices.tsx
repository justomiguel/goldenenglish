"use client";

import { useState, type ReactNode } from "react";
import { Banknote, CreditCard, Landmark } from "lucide-react";
import { RegistrationEnrollmentPayCashPanel } from "@/components/register/RegistrationEnrollmentPayCashPanel";
import { RegistrationEnrollmentPayChoiceRow } from "@/components/register/RegistrationEnrollmentPayChoiceRow";
import { RegistrationEnrollmentPayOnlinePanel } from "@/components/register/RegistrationEnrollmentPayOnlinePanel";
import { RegistrationEnrollmentPayTransferPanel } from "@/components/register/RegistrationEnrollmentPayTransferPanel";
import type { RegistrationMatriculaPayActionLabels } from "@/components/register/RegistrationMatriculaPayActions";
import {
  enrollmentPayChoicePaths,
  type EnrollmentPayChoicePath,
} from "@/lib/register/enrollmentPayChoicePaths";
import type { RegistrationPublicPayMethod } from "@/lib/register/resolveRegistrationPublicPayMethods";

const RADIO_NAME = "enrollment-pay-choice";

export function RegistrationEnrollmentPayChoices({
  methods,
  transferInstructions,
  labels,
  pending,
  receiptBusy,
  receiptOk,
  homeHref,
  leavingLabel,
  onFlow,
  onMercadoPago,
  onCash,
  onReceipt,
}: {
  methods: RegistrationPublicPayMethod[];
  transferInstructions: string | null;
  labels: RegistrationMatriculaPayActionLabels;
  pending: boolean;
  receiptBusy: boolean;
  receiptOk: boolean;
  homeHref?: string;
  leavingLabel?: string;
  onFlow: () => void;
  onMercadoPago: () => void;
  onCash: () => void;
  onReceipt: (data: FormData) => void;
}) {
  const bankText = (transferInstructions ?? "").trim();
  const paths = enrollmentPayChoicePaths({
    methods,
    transferInstructions: bankText,
    cash: Boolean(labels.cash),
  });
  const [selected, setSelected] = useState<EnrollmentPayChoicePath | null>(
    receiptOk && paths.includes("transfer")
      ? "transfer"
      : paths.length === 1
        ? paths[0]
        : null,
  );
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const showRadios = paths.length > 1;
  const openPath = showRadios ? selected : paths[0] ?? null;

  function panelFor(path: EnrollmentPayChoicePath): ReactNode {
    if (path === "online") {
      return (
        <RegistrationEnrollmentPayOnlinePanel
          methods={methods}
          labels={labels}
          pending={pending}
          onFlow={onFlow}
          onMercadoPago={onMercadoPago}
        />
      );
    }
    if (path === "transfer") {
      return (
        <RegistrationEnrollmentPayTransferPanel
          transferInstructions={bankText}
          labels={labels}
          pending={pending}
          receiptBusy={receiptBusy}
          receiptOk={receiptOk}
          fileName={receiptFile?.name ?? ""}
          homeHref={homeHref}
          leavingLabel={leavingLabel}
          onFile={setReceiptFile}
          onReceipt={(data) => {
            if (receiptFile) data.set("receipt", receiptFile);
            onReceipt(data);
          }}
        />
      );
    }
    return (
      <RegistrationEnrollmentPayCashPanel labels={labels} pending={pending} onCash={onCash} />
    );
  }

  function rowFor(path: EnrollmentPayChoicePath) {
    if (path === "online") {
      return (
        <RegistrationEnrollmentPayChoiceRow
          path="online"
          name={RADIO_NAME}
          title={labels.online ?? labels.flow}
          hint={labels.onlineHint}
          icon={CreditCard}
          selected={selected === "online"}
          onSelect={() => setSelected("online")}
        />
      );
    }
    if (path === "transfer") {
      return (
        <RegistrationEnrollmentPayChoiceRow
          path="transfer"
          name={RADIO_NAME}
          title={labels.transfer}
          hint={labels.transferHint}
          icon={Landmark}
          selected={selected === "transfer"}
          onSelect={() => setSelected("transfer")}
        />
      );
    }
    return (
      <RegistrationEnrollmentPayChoiceRow
        path="cash"
        name={RADIO_NAME}
        title={labels.cashTitle ?? labels.cash ?? ""}
        hint={labels.cashHint}
        icon={Banknote}
        selected={selected === "cash"}
        onSelect={() => setSelected("cash")}
      />
    );
  }

  return (
    <div className="space-y-3">
      {showRadios ? (
        <fieldset className="min-w-0 space-y-3 border-0 p-0">
          {labels.chooseLead ? (
            <legend className="px-0 text-sm font-medium text-[var(--color-foreground)]">
              {labels.chooseLead}
            </legend>
          ) : null}
          {paths.map((path) => (
            <div key={path} className="space-y-3">
              {rowFor(path)}
              {openPath === path ? panelFor(path) : null}
            </div>
          ))}
        </fieldset>
      ) : openPath ? (
        panelFor(openPath)
      ) : null}
    </div>
  );
}
