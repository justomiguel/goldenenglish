import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildSectionCollectionsView,
  type SectionCollectionsStudentInput,
} from "@/lib/billing/buildSectionCollectionsView";
import type { StudentMonthlyPaymentRecord } from "@/lib/billing/buildStudentMonthlyPaymentsRow";
import type { SectionCollectionsView } from "@/types/sectionCollections";
import { loadSectionYearPayments } from "@/lib/billing/loadSectionYearPayments";
import { chunkedIn } from "@/lib/supabase/chunkedIn";
import {
  loadActiveEnrollments,
  loadActivePlans,
  loadSectionMeta,
  mapScholarship,
  studentDisplayName,
  type ProfileRow,
  type ScholarshipDbRow,
  type SectionMeta,
  type StudentPromotionDbRow,
} from "@/lib/billing/loadAdminSectionCollectionsViewQueries";
import { activePromotionLabel } from "@/lib/billing/studentPromotionStatus";
import { loadSectionBillingModes } from "@/lib/billing/loadSectionBillingModes";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import type { BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { EnrollmentFeeReceiptStatus } from "@/types/studentMonthlyPayments";

function normalizeEnrollmentReceiptStatus(
  raw: string | null | undefined,
): EnrollmentFeeReceiptStatus | null {
  if (raw === "pending" || raw === "approved" || raw === "rejected") return raw;
  return null;
}

export interface LoadAdminSectionCollectionsOptions {
  todayYear: number;
  todayMonth: number;
  bundleCharges?: BundleChargeIndex;
}

/**
 * Bounded loader: only reads rows for one section + one calendar year. The
 * number of rows scales with the number of active students in that section
 * (decenas por sección por diseño de negocio).
 */
export async function loadAdminSectionCollectionsView(
  supabase: SupabaseClient,
  sectionId: string,
  opts: LoadAdminSectionCollectionsOptions,
): Promise<SectionCollectionsView | null> {
  const meta = await loadSectionMeta(supabase, sectionId);
  if (!meta) return null;

  const [enrollments, plans, billingModes] = await Promise.all([
    loadActiveEnrollments(supabase, sectionId),
    loadActivePlans(supabase, sectionId),
    loadSectionBillingModes(supabase, [sectionId]),
  ]);
  const sectionBillingMode = billingModes.get(sectionId) ?? null;
  const studentIds = enrollments.map((e) => e.student_id);
  const enrolledAtByStudent = new Map<string, string | null>();
  const enrollmentByStudent = new Map<string, (typeof enrollments)[number]>();
  for (const e of enrollments) {
    enrolledAtByStudent.set(e.student_id, e.created_at);
    enrollmentByStudent.set(e.student_id, e);
  }

  const bundleCharges =
    opts.bundleCharges ??
    (await loadBundleCharges({ studentIds, sectionIds: [sectionId] }));

  if (studentIds.length === 0) {
    return buildSectionCollectionsView({
      sectionId: meta.id,
      sectionName: meta.name,
      cohortId: meta.cohortId,
      cohortName: meta.cohortName,
      todayYear: opts.todayYear,
      todayMonth: opts.todayMonth,
      plans,
      students: [],
      bundleCharges,
      sectionStartsOn: meta.startsOn,
      sectionEndsOn: meta.endsOn,
      scheduleSlots: meta.scheduleSlots,
      sectionEnrollmentFeeAmount: meta.enrollmentFeeAmount,
      monthlyFeeChargeMode: meta.monthlyFeeChargeMode,
      allowAdvanceMonthlyPayment: meta.allowAdvanceMonthlyPayment,
      cohortDefaultMonthlyFee: meta.cohortDefaultMonthlyFee,
      sectionBillingMode,
    });
  }

  const [profiles, paymentRows, scholarshipsRes, promotions] = await Promise.all([
    chunkedIn<ProfileRow>(
      supabase,
      "profiles",
      "id",
      studentIds,
      "id, first_name, last_name, dni_or_passport, enrollment_fee_exempt, enrollment_exempt_reason",
    ),
    loadSectionYearPayments(supabase, sectionId, opts.todayYear),
    supabase
      .from("section_enrollment_scholarships")
      .select(
        "id, enrollment_id, student_id, discount_percent, note, valid_from_year, valid_from_month, valid_until_year, valid_until_month, is_active",
      )
      .eq("section_id", sectionId),
    chunkedIn<StudentPromotionDbRow>(
      supabase,
      "student_promotions",
      "student_id",
      studentIds,
      "student_id, code_snapshot, promotion_snapshot, applies_to_snapshot, monthly_months_remaining, enrollment_consumed, applied_at",
    ),
  ]);

  const paymentsByStudent = new Map<string, StudentMonthlyPaymentRecord[]>();
  for (const raw of paymentRows) {
    const list = paymentsByStudent.get(raw.student_id) ?? [];
    list.push({
      id: raw.id,
      sectionId: raw.section_id,
      month: Number(raw.month),
      year: Number(raw.year),
      amount: raw.amount == null ? null : Number(raw.amount),
      status: raw.status,
      receiptSignedUrl: null,
      paymentMethod: raw.payment_method ?? null,
      paidOn: raw.paid_on ?? null,
    });
    paymentsByStudent.set(raw.student_id, list);
  }

  const scholarshipsByStudent = new Map<string, ScholarshipDbRow[]>();
  for (const row of (scholarshipsRes.data ?? []) as ScholarshipDbRow[]) {
    const list = scholarshipsByStudent.get(row.student_id) ?? [];
    list.push(row);
    scholarshipsByStudent.set(row.student_id, list);
  }

  const promotionsByStudent = new Map<string, StudentPromotionDbRow[]>();
  for (const row of promotions) {
    const list = promotionsByStudent.get(row.student_id) ?? [];
    list.push(row);
    promotionsByStudent.set(row.student_id, list);
  }

  const profileById = new Map<string, ProfileRow>();
  for (const p of profiles) profileById.set(p.id, p);

  const students: SectionCollectionsStudentInput[] = studentIds.map((id) => {
    const profile = profileById.get(id) ?? {
      id,
      first_name: null,
      last_name: null,
      dni_or_passport: null,
      enrollment_fee_exempt: null,
      enrollment_exempt_reason: null,
    };
    const enrollment = enrollmentByStudent.get(id) ?? null;
    return {
      studentId: id,
      studentName: studentDisplayName(profile),
      documentLabel: profile.dni_or_passport,
      scholarships: (scholarshipsByStudent.get(id) ?? []).map(mapScholarship),
      enrollmentFeeExempt:
        enrollment
          ? Boolean(enrollment.enrollment_fee_exempt)
          : Boolean(profile.enrollment_fee_exempt),
      enrollmentExemptReason:
        enrollment
          ? enrollment.enrollment_exempt_reason
          : profile.enrollment_exempt_reason,
      enrollmentId: enrollment?.id ?? null,
      enrollmentFeeReceiptStatus: normalizeEnrollmentReceiptStatus(
        enrollment?.enrollment_fee_receipt_status,
      ),
      enrollmentFeeReceiptSignedUrl: null,
      lastEnrollmentPaidAt: enrollment?.last_enrollment_paid_at ?? null,
      enrollmentFeePaidMethod: enrollment?.enrollment_fee_paid_method ?? null,
      enrollmentFeePaidOn: enrollment?.enrollment_fee_paid_on ?? null,
      activePromotionLabel: activePromotionLabel(promotionsByStudent.get(id)),
      payments: paymentsByStudent.get(id) ?? [],
      enrolledAt: enrolledAtByStudent.get(id) ?? null,
    };
  });

  return buildSectionCollectionsView({
    sectionId: meta.id,
    sectionName: meta.name,
    cohortId: meta.cohortId,
    cohortName: meta.cohortName,
    todayYear: opts.todayYear,
    todayMonth: opts.todayMonth,
    plans,
    students,
    sectionStartsOn: meta.startsOn,
    sectionEndsOn: meta.endsOn,
    scheduleSlots: meta.scheduleSlots,
    sectionEnrollmentFeeAmount: meta.enrollmentFeeAmount,
    monthlyFeeChargeMode: meta.monthlyFeeChargeMode,
    sectionBillingMode,
    cohortDefaultMonthlyFee: meta.cohortDefaultMonthlyFee,
    bundleCharges,
  });
}

export type { SectionMeta as LoadedSectionMeta };
