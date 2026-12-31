"use server";

import { headers } from "next/headers";
import { clientIpFromHeaders } from "@/lib/analytics/recordTrafficPageHitServer";
import { logServerWarn } from "@/lib/logging/serverActionLog";
import { lookupRegistrationStudent } from "@/lib/register/lookupRegistrationStudent";
import type { LookupRegistrationStudentResult } from "@/lib/register/lookupRegistrationStudent";
import { checkRegistrationLookupRateLimit } from "@/lib/register/registrationLookupRateLimit";
import { resolveRequestTenant } from "@/lib/tenant/tenantRequestContext";

export async function lookupRegistrationStudentAction(
  dni: string,
): Promise<LookupRegistrationStudentResult> {
  const [requestHeaders, tenant] = await Promise.all([headers(), resolveRequestTenant()]);
  const tenantSlug = tenant?.slug ?? null;
  const allowed = checkRegistrationLookupRateLimit({
    ip: clientIpFromHeaders((name) => requestHeaders.get(name)),
    tenantSlug,
  });
  if (!allowed) {
    await logServerWarn("lookupRegistrationStudentAction", {
      code: "lookup_rate_limited",
      tenantSlug,
    });
    return { ok: false, code: "lookup_rate_limited" };
  }
  return lookupRegistrationStudent(dni);
}
