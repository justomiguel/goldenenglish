import type { SupabaseClient } from "@supabase/supabase-js";
import { allBundleRows, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { mapDropInBooking } from "@/lib/billing/bundlePricing/server/mapDropInBooking";
import type { DropInBooking } from "@/types/bundlePricing";

const COLUMNS = "id, registration_id, section_id, class_date, amount, currency, status";
const CHUNK = 200;

/** Open and past bookings of one plan section from a date. Other cohorts get []. Throws on a read error. */
export async function loadSectionDropInBookings(
  admin: SupabaseClient,
  cohortId: string,
  sectionId: string,
  from: string,
): Promise<DropInBooking[]> {
  const [section] = await bundleRows(
    admin.from("academic_sections").select("name, cohort_id").eq("id", sectionId),
  );
  if (!section || section.cohort_id !== cohortId) return [];
  const raw = await allBundleRows((a, b) =>
    admin
      .from("drop_in_bookings")
      .select(COLUMNS)
      .eq("section_id", sectionId)
      .gte("class_date", from)
      .neq("status", "cancelled")
      .order("class_date")
      .order("id")
      .range(a, b),
  );
  const ids = [...new Set(raw.map((r) => String(r.registration_id)))];
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK) chunks.push(ids.slice(i, i + CHUNK));
  const people = (
    await Promise.all(
      chunks.map((chunk) =>
        bundleRows(admin.from("registrations").select("id, first_name, last_name").in("id", chunk)),
      ),
    )
  ).flat();
  const byId = new Map(people.map((p) => [String(p.id), p]));
  return raw.flatMap(
    (item) => mapDropInBooking(item, byId.get(String(item.registration_id)), String(section.name ?? "")) ?? [],
  );
}
