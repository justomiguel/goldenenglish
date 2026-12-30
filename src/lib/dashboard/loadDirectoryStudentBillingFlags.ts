import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSectionBillingModes } from "@/lib/billing/loadSectionBillingModes";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import type { ScholarshipRow } from "@/lib/billing/scholarshipPeriod";
import {
  directoryFlagsFromEnrollmentFacts,
  type DirectoryStudentBillingFlags,
} from "@/lib/dashboard/directoryBillingStatus";
import {
  directoryEnrollmentFeeAmount,
  monthlySignalForStudent,
  type DirectoryFlagEnrollmentRow,
  type DirectoryFlagPaymentRow,
} from "@/lib/dashboard/directoryMonthlySignal";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import {
  mapSectionFeePlanRow,
  type SectionFeePlan,
  type SectionFeePlanRowDb,
} from "@/types/sectionFeePlan";

type ScholarshipDbRow = {
  enrollment_id: string;
  discount_percent: number | string;
  note: string | null;
  valid_from_year: number;
  valid_from_month: number;
  valid_until_year: number | null;
  valid_until_month: number | null;
  is_active: boolean;
};

const ENROLLMENT_SELECT =
  "id, student_id, section_id, created_at, enrollment_fee_exempt, enrollment_fee_receipt_status, last_enrollment_paid_at, academic_sections(id, name, starts_on, ends_on, schedule_slots, enrollment_fee_amount, monthly_fee_charge_mode, allow_advance_monthly_payment, academic_cohorts(name, default_enrollment_fee_amount, default_monthly_fee))";

export async function loadDirectoryStudentBillingFlags(
  admin: SupabaseClient,
  studentIds: string[],
  refDate = new Date(),
): Promise<Map<string, DirectoryStudentBillingFlags>> {
  const ids = studentIds.filter((id) => id.trim().length > 0);
  if (ids.length === 0) return new Map();

  const todayYear = refDate.getFullYear();
  const todayMonth = refDate.getMonth() + 1;
  const [enrollResult, scholarshipResult, paymentResult] = await Promise.all([
    admin.from("section_enrollments").select(ENROLLMENT_SELECT).in("student_id", ids).eq("status", "active"),
    admin
      .from("section_enrollment_scholarships")
      .select(
        "enrollment_id, discount_percent, note, valid_from_year, valid_from_month, valid_until_year, valid_until_month, is_active",
      )
      .in("student_id", ids)
      .eq("is_active", true),
    admin
      .from("payments")
      .select("id, student_id, section_id, month, year, amount, status")
      .in("student_id", ids)
      .eq("year", todayYear),
  ]);
  if (enrollResult.error) {
    logSupabaseClientError("loadDirectoryStudentBillingFlags:section_enrollments", enrollResult.error, {
      studentCount: ids.length,
    });
  }

  const enrollments = (enrollResult.data ?? []) as DirectoryFlagEnrollmentRow[];
  const sectionIds = [...new Set(enrollments.map((row) => row.section_id))];
  const [billingModes, planResult, charges] = await Promise.all([
    loadSectionBillingModes(admin, sectionIds),
    sectionIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : admin
          .from("section_fee_plans")
          .select(
            "id, section_id, effective_from_year, effective_from_month, monthly_fee, currency, archived_at",
          )
          .in("section_id", sectionIds)
          .is("archived_at", null),
    loadBundleCharges({ studentIds: ids, sectionIds }),
  ]);

  const plansBySection = new Map<string, SectionFeePlan[]>();
  for (const raw of (planResult.data ?? []) as SectionFeePlanRowDb[]) {
    const plan = mapSectionFeePlanRow(raw);
    const list = plansBySection.get(plan.sectionId) ?? [];
    list.push(plan);
    plansBySection.set(plan.sectionId, list);
  }

  const scholarshipsByEnrollment = new Map<string, ScholarshipRow[]>();
  for (const raw of (scholarshipResult.data ?? []) as ScholarshipDbRow[]) {
    const list = scholarshipsByEnrollment.get(raw.enrollment_id) ?? [];
    list.push({
      id: raw.enrollment_id,
      discount_percent: Number(raw.discount_percent),
      note: raw.note,
      valid_from_year: raw.valid_from_year,
      valid_from_month: raw.valid_from_month,
      valid_until_year: raw.valid_until_year,
      valid_until_month: raw.valid_until_month,
      is_active: Boolean(raw.is_active),
    });
    scholarshipsByEnrollment.set(raw.enrollment_id, list);
  }

  const payments = (paymentResult.data ?? []) as DirectoryFlagPaymentRow[];
  const enrollmentsByStudent = new Map<string, DirectoryFlagEnrollmentRow[]>();
  for (const row of enrollments) {
    const list = enrollmentsByStudent.get(row.student_id) ?? [];
    list.push(row);
    enrollmentsByStudent.set(row.student_id, list);
  }

  const monthlyByStudent = new Map<string, { applies: boolean; overdue: boolean }>();
  for (const id of ids) {
    monthlyByStudent.set(
      id,
      monthlySignalForStudent(
        id,
        enrollmentsByStudent.get(id) ?? [],
        plansBySection,
        payments,
        scholarshipsByEnrollment,
        billingModes,
        todayYear,
        todayMonth,
        charges,
      ),
    );
  }

  return directoryFlagsFromEnrollmentFacts({
    studentIds: ids,
    enrollments: enrollments.map((row) => ({
      studentId: row.student_id,
      createdAt: row.created_at,
      amount: directoryEnrollmentFeeAmount(row),
      exempt: Boolean(row.enrollment_fee_exempt),
      lastEnrollmentPaidAt: row.last_enrollment_paid_at ?? null,
      receiptStatus: row.enrollment_fee_receipt_status ?? null,
    })),
    monthlyByStudent,
  });
}
