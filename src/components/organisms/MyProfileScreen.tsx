"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Mail } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Label } from "@/components/atoms/Label";
import type { Dictionary } from "@/types/i18n";
import type { FileUploadProgressLabels } from "@/types/fileUploadProgressLabels";
import { ProfileAvatarChangeFab } from "@/components/molecules/ProfileAvatarChangeFab";
import { MyProfilePersonalForm } from "@/components/molecules/MyProfilePersonalForm";
import { MyProfileChangePasswordModal } from "@/components/molecules/MyProfileChangePasswordModal";
import { ClassReminderPrefsSection } from "@/components/molecules/ClassReminderPrefsSection";
import {
  TutorFinancialAccessSection,
  type TutorFinancialAccessRow,
} from "@/components/molecules/TutorFinancialAccessSection";
import {
  StudentFichaPanel,
  type StudentFichaPanelProps,
} from "@/components/dashboard/StudentFichaPanel";
import { ADMIN_TOUR_ANCHORS } from "@/lib/admin-tutorials/selectors";
import { PARENT_TOUR_ANCHORS } from "@/lib/parent-tutorials/selectors";

export interface MyProfileScreenProps {
  locale: string;
  email: string;
  initial: {
    firstName: string;
    lastName: string;
    phone: string;
    dni: string;
    birthDate: string;
    homeAddressText: string;
    homePlaceId: string;
  };
  minorPersonalLocked: boolean;
  avatarDisplayUrl: string | null;
  displayName: string;
  labels: Dictionary["dashboard"]["myProfile"];
  fileUploadProgress: FileUploadProgressLabels;
  classReminder?: {
    studentId: string;
    initial: Record<string, unknown> | null;
    studentLabels: Dictionary["dashboard"]["student"];
  } | null;
  /**
   * Sólo para alumnos mayores con tutores enlazados: lista los tutores y su
   * estado de acceso financiero, con botón para revocar/restaurar. Cuando es
   * `null` (alumnos menores, no-alumnos, o sin vínculos) la sección no se monta.
   */
  tutorFinancialAccess?: TutorFinancialAccessRow[] | null;
  /** Optional ficha. `null` when the institute has none or the account is not a student. */
  studentFicha?: StudentFichaPanelProps | null;
}

export function MyProfileScreen({
  locale,
  email,
  initial,
  minorPersonalLocked,
  avatarDisplayUrl,
  displayName,
  labels,
  fileUploadProgress,
  classReminder = null,
  tutorFinancialAccess = null,
  studentFicha = null,
}: MyProfileScreenProps) {
  const router = useRouter();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const avatarFabLabels = useMemo(
    () => ({
      avatarFabAria: labels.avatarFabAria,
      avatarFabTooltip: labels.avatarFabTooltip,
      avatarMenuTakePhoto: labels.avatarMenuTakePhoto,
      avatarMenuUpload: labels.avatarMenuUpload,
      avatarHint: labels.avatarHint,
      avatarSuccess: labels.avatarSuccess,
      avatarError: labels.avatarError,
      avatarTooBig: labels.avatarTooBig,
      avatarInvalidType: labels.avatarInvalidType,
      avatarSessionMissing: labels.avatarSessionMissing,
      avatarProfileMissing: labels.avatarProfileMissing,
      avatarNoFile: labels.avatarNoFile,
      avatarWebcamTitle: labels.avatarWebcamTitle,
      avatarWebcamLead: labels.avatarWebcamLead,
      avatarWebcamCapture: labels.avatarWebcamCapture,
      avatarWebcamCancel: labels.avatarWebcamCancel,
      avatarWebcamPermissionDenied: labels.avatarWebcamPermissionDenied,
      avatarWebcamOpenFailed: labels.avatarWebcamOpenFailed,
    }),
    [labels],
  );

  return (
    <div
      className="mx-auto w-full max-w-3xl md:max-w-[48rem]"
      data-tour={PARENT_TOUR_ANCHORS.profileForm}
    >
      <div
        data-tour={ADMIN_TOUR_ANCHORS.profileHeader}
        className="overflow-hidden rounded-xl border border-[color-mix(in_srgb,var(--color-accent)_24%,var(--color-border))] bg-[var(--color-surface)] shadow-[var(--shadow-card)] ring-1 ring-[color-mix(in_srgb,var(--color-accent)_22%,transparent)]"
      >
        <div className="dashboard-profile-cover h-28 sm:h-32 md:h-36" aria-hidden />

        <div className="relative px-4 pb-8 pt-0 sm:px-8">
          <div data-tour={ADMIN_TOUR_ANCHORS.profileAvatar} className="-mt-[4.75rem] inline-block sm:-mt-20">
            <ProfileAvatarChangeFab
              locale={locale}
              displayName={displayName}
              avatarDisplayUrl={avatarDisplayUrl}
              labels={avatarFabLabels}
              fileUploadProgress={fileUploadProgress}
            />
          </div>

          <div className="mt-3 max-w-2xl">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-primary)] sm:text-[1.75rem]">
              {displayName}
            </h1>
            <span
              className="mt-2 block h-1 w-12 rounded-full bg-[var(--color-accent)]"
              aria-hidden
            />
            <div className="mt-4">
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden strokeWidth={2} />
                <Label htmlFor="mp-email-ro" className="text-xs font-medium text-[var(--color-muted-foreground)]">
                  {labels.emailLabel}
                </Label>
              </div>
              <p
                id="mp-email-ro"
                className="mt-1 break-all text-sm font-semibold text-[var(--color-primary)] sm:text-base"
              >
                {email}
              </p>
              <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">{labels.emailHint}</p>
            </div>
            <p className="mt-5 max-w-prose text-sm leading-relaxed text-[var(--color-muted-foreground)]">
              {labels.lead}
            </p>
          </div>

          <section className="mt-8 border-t border-[color-mix(in_srgb,var(--color-accent)_20%,var(--color-border))] pt-8">
            <div data-tour={ADMIN_TOUR_ANCHORS.profilePersonalForm}>
              <MyProfilePersonalForm
                locale={locale}
                minorPersonalLocked={minorPersonalLocked}
                initial={initial}
                labels={labels}
                layout="inset"
              />
            </div>
            {studentFicha ? (
              <StudentFichaPanel
                {...studentFicha}
                className="mt-8 border-t border-[color-mix(in_srgb,var(--color-accent)_20%,var(--color-border))] pt-6"
              />
            ) : null}
            {classReminder ? (
              <ClassReminderPrefsSection
                locale={locale}
                studentId={classReminder.studentId}
                initial={classReminder.initial as never}
                labels={classReminder.studentLabels}
              />
            ) : null}
            {tutorFinancialAccess ? (
              <TutorFinancialAccessSection
                locale={locale}
                tutors={tutorFinancialAccess}
                labels={labels}
              />
            ) : null}
            <div
              data-tour={ADMIN_TOUR_ANCHORS.profilePassword}
              className="mt-8 border-t border-[color-mix(in_srgb,var(--color-accent)_20%,var(--color-border))] pt-6"
            >
              <p className="max-w-prose text-sm text-[var(--color-muted-foreground)]">{labels.passwordSectionLead}</p>
              <Button
                type="button"
                variant="secondary"
                className="mt-4 min-h-[44px]"
                onClick={() => setPasswordModalOpen(true)}
              >
                <KeyRound className="h-4 w-4 shrink-0" aria-hidden />
                {labels.passwordModalTrigger}
              </Button>
            </div>
          </section>

          <MyProfileChangePasswordModal
            open={passwordModalOpen}
            onOpenChange={setPasswordModalOpen}
            locale={locale}
            labels={labels}
            onSuccess={() => router.refresh()}
          />
        </div>
      </div>
    </div>
  );
}
