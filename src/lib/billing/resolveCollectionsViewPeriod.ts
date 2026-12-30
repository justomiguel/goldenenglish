import type { SupabaseClient } from "@supabase/supabase-js";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { optionalBundleClient } from "@/lib/billing/bundlePricing/server/optionalBundleClient";

// REGRESSION CHECK: a future bundle year must not mark January as overdue.

const SECTION_LIMIT = 80;

export type CollectionsViewPeriod = {
  year: number;
  todayMonth: number;
};

export function parseCollectionsYear(input: string | undefined, fallback: number): number {
  if (!input) return fallback;
  const n = Number.parseInt(input, 10);
  if (!Number.isFinite(n) || n < 2000 || n > 2100) return fallback;
  return n;
}

function hasExplicitYear(input: string | undefined): boolean {
  if (!input) return false;
  const n = Number.parseInt(input, 10);
  return Number.isFinite(n) && n >= 2000 && n <= 2100;
}

/** Month used as "today" for overdue checks. A later bundle year uses 0. */
export function collectionsTodayMonth(input: {
  shownYear: number;
  calendarYear: number;
  calendarMonth: number;
  bundleCohort: boolean;
}): number {
  if (input.shownYear === input.calendarYear) return input.calendarMonth;
  if (input.bundleCohort && input.shownYear > input.calendarYear) return 0;
  return 12;
}

function yearFromIso(iso: string | null | undefined): number | null {
  if (!iso || iso.length < 4) return null;
  const year = Number.parseInt(iso.slice(0, 4), 10);
  return Number.isFinite(year) ? year : null;
}

async function loadSectionScope(
  supabase: SupabaseClient,
  sectionId: string,
): Promise<{ cohortId: string | null; startYear: number | null }> {
  const { data } = await supabase
    .from("academic_sections")
    .select("cohort_id, starts_on")
    .eq("id", sectionId)
    .maybeSingle();
  const row = data as { cohort_id?: string | null; starts_on?: string | null } | null;
  return {
    cohortId: row?.cohort_id ? String(row.cohort_id) : null,
    startYear: yearFromIso(row?.starts_on ?? null),
  };
}

async function loadCohortScope(
  supabase: SupabaseClient,
  cohortId: string,
): Promise<{ sectionIds: string[]; startYear: number | null }> {
  const { data } = await supabase
    .from("academic_sections")
    .select("id, starts_on")
    .eq("cohort_id", cohortId)
    .limit(SECTION_LIMIT);
  const rows = (data ?? []) as Array<{ id?: string; starts_on?: string | null }>;
  const years = rows.map((row) => yearFromIso(row.starts_on ?? null)).filter((year): year is number => year != null);
  return {
    sectionIds: rows.map((row) => String(row.id)).filter((id) => id.length > 0),
    startYear: years.length > 0 ? Math.min(...years) : null,
  };
}

function defaultBundleYear(chargeYears: number[], startYear: number | null, calendarYear: number): number {
  if (chargeYears.length > 0) {
    const first = Math.min(...chargeYears);
    return first > calendarYear ? first : calendarYear;
  }
  if (startYear != null && startYear > calendarYear) return startYear;
  return calendarYear;
}

/**
 * Year and today-month for admin collections.
 * A missing year on the bundle cohort opens the charge year. Other cohorts keep the calendar year.
 */
export async function resolveCollectionsViewPeriod(input: {
  supabase: SupabaseClient;
  explicitYear?: string;
  cohortId?: string | null;
  sectionId?: string | null;
  now?: Date;
}): Promise<CollectionsViewPeriod> {
  const now = input.now ?? new Date();
  const calendarYear = now.getFullYear();
  const calendarMonth = now.getMonth() + 1;
  const explicit = hasExplicitYear(input.explicitYear);
  const legacyYear = parseCollectionsYear(input.explicitYear, calendarYear);
  const legacy: CollectionsViewPeriod = {
    year: legacyYear,
    todayMonth: collectionsTodayMonth({
      shownYear: legacyYear,
      calendarYear,
      calendarMonth,
      bundleCohort: false,
    }),
  };

  try {
    const admin = (await optionalBundleClient()) ?? input.supabase;
    const ref = await loadBundlePlanRef(admin);
    if (!ref?.isActive) return legacy;

    let cohortId = input.cohortId ?? null;
    let startYear: number | null = null;
    let sectionIds: string[] | undefined;
    if (input.sectionId) {
      const scope = await loadSectionScope(input.supabase, input.sectionId);
      cohortId = cohortId ?? scope.cohortId;
      startYear = scope.startYear;
      sectionIds = [input.sectionId];
    } else if (cohortId) {
      const scope = await loadCohortScope(input.supabase, cohortId);
      startYear = scope.startYear;
      sectionIds = scope.sectionIds.length > 0 ? scope.sectionIds : undefined;
    }
    if (!cohortId || cohortId !== ref.cohortId) return legacy;

    let year = legacyYear;
    if (!explicit) {
      const charges = await loadBundleCharges(sectionIds ? { sectionIds } : {}, admin);
      year = defaultBundleYear(
        charges.charges.map((charge) => charge.year),
        startYear,
        calendarYear,
      );
    }
    return {
      year,
      todayMonth: collectionsTodayMonth({
        shownYear: year,
        calendarYear,
        calendarMonth,
        bundleCohort: true,
      }),
    };
  } catch {
    return legacy;
  }
}
