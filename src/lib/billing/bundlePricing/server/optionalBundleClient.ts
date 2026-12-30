import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

/** For shared screens. A process without a service key has no bundle plan to show. */
export async function optionalBundleClient(): Promise<SupabaseClient | null> {
  try {
    return await createAdminClient();
  } catch {
    return null;
  }
}
