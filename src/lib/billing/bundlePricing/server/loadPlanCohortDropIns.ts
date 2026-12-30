import { attendanceDropInFrom } from "@/lib/billing/bundlePricing/attendanceDropInDates";
import { bundleDbFail, bundleToday } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { loadSectionDropInBookings } from "@/lib/billing/bundlePricing/server/loadSectionDropInBookings";
import { optionalBundleClient } from "@/lib/billing/bundlePricing/server/optionalBundleClient";
import type { DropInBooking } from "@/types/bundlePricing";

/** Drop-in rows for an attendance view. Call it only after the access check. Null hides the block. */
export async function loadPlanCohortDropIns(
  sectionId: string,
  classDays: string[] | undefined,
): Promise<DropInBooking[] | null> {
  const admin = await optionalBundleClient();
  if (!admin) return null;
  try {
    const ref = await loadBundlePlanRef(admin);
    if (!ref) return null;
    const rows = await loadSectionDropInBookings(
      admin,
      ref.cohortId,
      sectionId,
      attendanceDropInFrom(classDays, bundleToday()),
    );
    return rows.length > 0 ? rows : null;
  } catch (err) {
    await bundleDbFail("bundle.attendanceDropIns", err, "bundle_quote_unavailable", { sectionId });
    return null;
  }
}
