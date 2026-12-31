"use client";

import { useState, type FormEvent } from "react";
import { ClipboardList, Eye, EyeOff, Pencil, Save, X } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import {
  AdminRegistrationUniformExtras,
  type UniformExtrasLabels,
} from "@/components/dashboard/AdminRegistrationUniformExtras";
import { useStudentFichaSave, type StudentFichaFailure } from "@/hooks/useStudentFichaSave";
import { explainCodedFailure } from "@/lib/errors/revealFailureCode";
import type { StudentFichaData } from "@/lib/students/ficha/loadStudentFicha";
import type { Dictionary } from "@/types/i18n";
import { NagoFichaFields } from "@/variants/owned/nago/pieces/NagoFichaFields";
import { nagoFichaFieldLabel } from "@/variants/owned/nago/pieces/nagoFichaIssue";
import { readNagoExtrasFromFormData } from "@/variants/owned/nago/pieces/readNagoExtrasFromFormData";

export interface StudentFichaPanelProps {
  locale: string;
  load: { kind: "error"; code: string } | { kind: "ready"; data: StudentFichaData };
  labels: Dictionary["dashboard"]["studentFicha"];
  fieldLabels: Pick<Dictionary["register"], "nagoPack" | "nagoProtocol">;
  summaryLabels: UniformExtrasLabels;
  /** The PWA group already shows the title. */
  omitTitle?: boolean;
  className?: string;
}

function failureText(props: StudentFichaPanelProps, failure: StudentFichaFailure): string {
  const field = failure.field ? nagoFichaFieldLabel(failure.field, props.fieldLabels) : "";
  return explainCodedFailure(
    failure.code,
    props.labels.errors,
    props.labels.errorUnknown,
  ).replace("{field}", field);
}

function ReadyFicha(props: StudentFichaPanelProps & { data: StudentFichaData }) {
  const { data, labels, locale } = props;
  const [view, setView] = useState<"closed" | "summary" | "edit">("closed");
  const [saved, setSaved] = useState(false);
  const { isLoading, error, save, clearError } = useStudentFichaSave({
    locale,
    studentId: data.studentId,
  });
  const canEdit = data.access === "edit";

  function show(next: typeof view) {
    clearError();
    setSaved(false);
    setView(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const ok = await save({
      ficha: readNagoExtrasFromFormData(fd),
      protocolAccepted: fd.get("nago_protocol_accepted") === "yes",
    });
    if (!ok) return;
    setView("closed");
    setSaved(true);
  }

  if (view === "edit") {
    return (
      <form onSubmit={onSubmit} className="space-y-5">
        <NagoFichaFields
          dict={props.fieldLabels}
          isMinor={data.isMinor}
          initial={data.ficha}
          tutorPrefill={data.tutorPrefill}
          signerPrefill={data.signerPrefill}
        />
        {error ? (
          <p role="alert" className="text-sm text-[var(--color-error)]">
            {failureText(props, error)}
          </p>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" className="min-h-[44px]" disabled={isLoading} isLoading={isLoading}>
            {!isLoading ? <Save className="h-4 w-4 shrink-0" aria-hidden /> : null}
            {labels.save}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-[44px]"
            disabled={isLoading}
            onClick={() => show("closed")}
          >
            <X className="h-4 w-4 shrink-0" aria-hidden />
            {labels.cancel}
          </Button>
        </div>
      </form>
    );
  }

  const status = data.ficha
    ? data.updatedAt
      ? labels.updatedAt.replace(
          "{date}",
          new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
            new Date(data.updatedAt),
          ),
        )
      : null
    : canEdit
      ? labels.empty
      : labels.emptyMinor;

  return (
    <div className="space-y-3">
      {saved ? (
        <p role="status" className="text-sm font-medium text-[var(--color-primary)]">
          {labels.saved}
        </p>
      ) : null}
      {status ? <p className="text-sm text-[var(--color-foreground)]">{status}</p> : null}
      {data.ficha && !canEdit ? (
        <p className="text-sm text-[var(--color-muted-foreground)]">{labels.readOnlyMinor}</p>
      ) : null}
      {view === "summary" ? (
        <AdminRegistrationUniformExtras
          tenantExtras={data.ficha}
          locale={locale}
          labels={props.summaryLabels}
        />
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        {data.ficha ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-[44px]"
            aria-expanded={view === "summary"}
            onClick={() => show(view === "summary" ? "closed" : "summary")}
          >
            {view === "summary" ? (
              <EyeOff className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <Eye className="h-4 w-4 shrink-0" aria-hidden />
            )}
            {view === "summary" ? labels.hide : labels.view}
          </Button>
        ) : null}
        {canEdit ? (
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px]"
            onClick={() => show("edit")}
          >
            {data.ficha ? (
              <Pencil className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <ClipboardList className="h-4 w-4 shrink-0" aria-hidden />
            )}
            {data.ficha ? labels.edit : labels.fill}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Optional ficha of one student. The profile, the ward edit page, and the admin dossier share it. */
export function StudentFichaPanel(props: StudentFichaPanelProps) {
  const { labels, load, omitTitle = false, className = "" } = props;
  return (
    <section className={`space-y-3 ${className}`.trim()}>
      {omitTitle ? null : (
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[var(--color-secondary)]">{labels.title}</h2>
          <p className="max-w-prose text-sm text-[var(--color-muted-foreground)]">{labels.lead}</p>
        </div>
      )}
      {load.kind === "error" ? (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {failureText(props, { ok: false, code: load.code })}
        </p>
      ) : (
        <ReadyFicha {...props} data={load.data} />
      )}
    </section>
  );
}
