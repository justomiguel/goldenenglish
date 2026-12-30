import { ClipboardList } from "lucide-react";
import { SectionAttendanceMatrix } from "@/components/organisms/SectionAttendanceMatrix";
import { AcademicSectionAreaBlock } from "@/components/molecules/AcademicSectionAreaBlock";
import type { TeacherAttendanceMatrixPayload } from "@/types/teacherAttendanceMatrix";
import type { Dictionary } from "@/types/i18n";
import type { TrialVisitorRow } from "@/lib/register/loadTrialVisitorsForSection";
import { TrialClassVisitorsPanel } from "@/components/organisms/TrialClassVisitorsPanel";
import { ADMIN_TOUR_ANCHORS } from "@/lib/admin-tutorials/selectors";
import {
  DropInAttendanceStaffList,
  type DropInStaffCopy,
} from "@/components/organisms/DropInAttendanceStaffList";
import type { DropInBooking } from "@/types/bundlePricing";

type TeacherAttendanceDict = Dictionary["dashboard"]["teacherSectionAttendance"];

export function AcademicSectionPageAttendancePanel({
  locale,
  sectionId,
  todayIso,
  attendanceScheduleLine,
  attendanceAreaLead,
  attendanceWindowOk,
  hasScheduleSlots,
  hasEligibleAttendanceDays,
  attendanceMatrix,
  editableByDate,
  dTeacherAttendance,
  trialVisitors = [],
  dropInBookings = null,
  dropInCopy,
}: {
  locale: string;
  sectionId: string;
  todayIso: string;
  attendanceScheduleLine: string;
  attendanceAreaLead: string;
  attendanceWindowOk: boolean;
  hasScheduleSlots: boolean;
  hasEligibleAttendanceDays: boolean;
  attendanceMatrix: TeacherAttendanceMatrixPayload | null;
  editableByDate: Record<string, boolean>;
  dTeacherAttendance: TeacherAttendanceDict;
  trialVisitors?: TrialVisitorRow[];
  dropInBookings?: DropInBooking[] | null;
  dropInCopy?: DropInStaffCopy;
}) {
  return (
    <div data-tour={ADMIN_TOUR_ANCHORS.sectionAttendanceRoot}>
      <AcademicSectionAreaBlock
        id="section-attendance-heading"
        title={dTeacherAttendance.title}
        lead={attendanceAreaLead}
        icon={ClipboardList}
      >
        {attendanceScheduleLine ? (
          <p className="text-xs text-[var(--color-muted-foreground)]">{attendanceScheduleLine}</p>
        ) : null}
        {!attendanceWindowOk ? (
          <p role="status" className="text-sm text-[var(--color-muted-foreground)]">
            {dTeacherAttendance.noEligibleClassDates}
          </p>
        ) : !hasScheduleSlots ? (
          <p role="status" className="text-sm text-[var(--color-muted-foreground)]">
            {dTeacherAttendance.noScheduleSlots}
          </p>
        ) : !hasEligibleAttendanceDays ? (
          <p role="status" className="text-sm text-[var(--color-muted-foreground)]">
            {dTeacherAttendance.noEligibleClassDates}
          </p>
        ) : attendanceMatrix ? (
          <SectionAttendanceMatrix
            variant="admin"
            locale={locale}
            sectionId={sectionId}
            todayIso={todayIso}
            initialPayloadJson={JSON.stringify(attendanceMatrix)}
            editableByDateJson={JSON.stringify(editableByDate)}
            scheduleLine={attendanceScheduleLine}
            matrixDict={dTeacherAttendance.matrix}
            offlineHint={dTeacherAttendance.offlineHint}
          />
        ) : null}
        <TrialClassVisitorsPanel
          locale={locale}
          sectionId={sectionId}
          visitors={trialVisitors}
          labels={dTeacherAttendance.trialVisitors}
        />
        {dropInBookings && dropInCopy ? (
          <DropInAttendanceStaffList locale={locale} bookings={dropInBookings} copy={dropInCopy} />
        ) : null}
      </AcademicSectionAreaBlock>
    </div>
  );
}
