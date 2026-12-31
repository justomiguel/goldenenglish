import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClientFromCredentials } from "@/lib/supabase/admin";
import { bindInstituteDataPlane } from "@/lib/supabase/bindInstituteDataPlane";

export type BoundInstituteAdminTenant = {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  dataMode?: string | null;
  postgresSchema?: string | null;
};

/** Service-role client bound to the institute schema. Project mode stays on public. */
export function createBoundInstituteAdminClient(
  tenant: BoundInstituteAdminTenant,
): SupabaseClient {
  return bindInstituteDataPlane(
    createAdminClientFromCredentials(tenant.supabaseUrl, tenant.supabaseServiceRoleKey),
    tenant,
  );
}
