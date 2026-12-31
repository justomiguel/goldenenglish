import type { RegisterLookupStatus } from "@/hooks/useRegisterDocumentLookup";
import { explainCodedFailure } from "@/lib/errors/revealFailureCode";
import type { Dictionary } from "@/types/i18n";

interface RegisterDocumentLookupStatusProps {
  dict: Dictionary["register"];
  status: RegisterLookupStatus;
  failureCode: string | null;
  match: { firstName: string; lastName: string } | null;
}

/** Live result under the document field. The line keeps its height, so the fields do not move while the person types. */
export function RegisterDocumentLookupStatus({
  dict,
  status,
  failureCode,
  match,
}: RegisterDocumentLookupStatusProps) {
  return (
    <div id="rg-dni-status" role="status" className="mt-1 min-h-5">
      {status === "searching" ? (
        <p className="text-xs text-[var(--color-muted-foreground)]">{dict.lookupSearching}</p>
      ) : null}
      {status === "failed" ? (
        <p className="text-xs text-[var(--color-error)]">
          {explainCodedFailure(failureCode, dict.lookupErrors, dict.lookupErrorUnknown)}
        </p>
      ) : null}
      {match ? (
        <div className="space-y-2 rounded-[var(--layout-border-radius)] border border-[var(--color-primary)]/30 bg-[var(--color-muted)]/40 p-4">
          <p className="text-sm font-semibold text-[var(--color-foreground)]">{dict.existingFoundTitle}</p>
          <p className="text-xs text-[var(--color-foreground)] sm:text-sm">
            {dict.existingPrefilledNotice
              .replace("{firstName}", match.firstName)
              .replace("{lastName}", match.lastName)}
          </p>
        </div>
      ) : null}
    </div>
  );
}
