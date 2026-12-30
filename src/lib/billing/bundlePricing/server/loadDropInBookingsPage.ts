import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TABLE_PAGE_SIZE } from "@/lib/dashboard/tableConstants";
import { bundleCount, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { mapDropInBooking } from "@/lib/billing/bundlePricing/server/mapDropInBooking";
import { requireOwnedBundlePlan } from "@/lib/billing/bundlePricing/server/requireOwnedBundlePlan";
import type { DropInBooking, DropInStatus } from "@/types/bundlePricing";

export type DropInListFilters = {
  sectionId?: string | null;
  status?: DropInStatus | null;
  classDate?: string | null;
  page?: number;
  pageSize?: number;
};

export type DropInBookingsPage = {
  rows: DropInBooking[];
  total: number;
  page: number;
  pageSize: number;
};

const COLUMNS = "id, registration_id, section_id, class_date, amount, currency, status";

/** Server page of drop-in bookings for the plan cohort. */
export async function loadDropInBookingsPage(
  admin: SupabaseClient,
  cohortId: string,
  filters: DropInListFilters = {},
): Promise<DropInBookingsPage | null> {
  const owned = await requireOwnedBundlePlan(admin, cohortId, "bundle.listDropIn");
  if (!owned.ok) return null;
  const pageSize = filters.pageSize ?? DEFAULT_TABLE_PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);
  const sectionIds = owned.plan.sections.map((s) => s.id);
  if (sectionIds.length === 0) return { rows: [], total: 0, page, pageSize };
  const from = (page - 1) * pageSize;
  let countQuery = admin
    .from("drop_in_bookings")
    .select("id", { count: "exact", head: true })
    .in("section_id", sectionIds);
  let listQuery = admin.from("drop_in_bookings").select(COLUMNS).in("section_id", sectionIds);
  if (filters.sectionId) {
    countQuery = countQuery.eq("section_id", filters.sectionId);
    listQuery = listQuery.eq("section_id", filters.sectionId);
  }
  if (filters.status) {
    countQuery = countQuery.eq("status", filters.status);
    listQuery = listQuery.eq("status", filters.status);
  }
  if (filters.classDate) {
    countQuery = countQuery.eq("class_date", filters.classDate);
    listQuery = listQuery.eq("class_date", filters.classDate);
  }
  const total = await bundleCount(countQuery);
  const raw = await bundleRows(
    listQuery.order("class_date", { ascending: false }).order("id").range(from, from + pageSize - 1),
  );
  const names = await loadDropInNames(admin, raw);
  const sectionName = new Map(owned.plan.sections.map((s) => [s.id, s.name]));
  const rows = raw.flatMap((row) => {
    const mapped = mapDropInBooking(
      row,
      names.get(String(row.registration_id)),
      sectionName.get(String(row.section_id)) ?? "",
    );
    return mapped ? [mapped] : [];
  });
  return { rows, total, page, pageSize };
}

async function loadDropInNames(admin: SupabaseClient, rows: Record<string, unknown>[]) {
  const ids = [...new Set(rows.map((r) => String(r.registration_id)).filter(Boolean))];
  const map = new Map<string, { first_name?: unknown; last_name?: unknown }>();
  if (ids.length === 0) return map;
  const people = await bundleRows(
    admin.from("registrations").select("id, first_name, last_name").in("id", ids),
  );
  for (const person of people) map.set(String(person.id), person);
  return map;
}
