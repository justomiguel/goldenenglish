import type { SupabaseClient } from "@supabase/supabase-js";
import {
  applyJoinBillingDisposition,
} from "@/lib/billing/applyJoinBillingDisposition";
import { withBundleJoinBilling } from "@/lib/billing/withBundleJoinBilling";
import { createJoinBillingDispositionPort } from "@/lib/billing/createJoinBillingDispositionPort";
import type { JoinBillingDisposition } from "@/lib/billing/joinBillingDispositionSchema";

export async function runJoinBillingDisposition(input: {
  admin: SupabaseClient;
  studentId: string;
  sectionIds: string[];
  disposition: JoinBillingDisposition;
  actorId: string;
  now?: Date;
  joinMonths?: Record<string, { year: number; month: number }>;
}): Promise<{ ok: true } | { ok: false; code: "seed_failed" }> {
  const port = withBundleJoinBilling(createJoinBillingDispositionPort(input.admin), input.admin);
  return applyJoinBillingDisposition(port, {
    studentId: input.studentId,
    sectionIds: input.sectionIds,
    disposition: input.disposition,
    actorId: input.actorId,
    now: input.now,
    joinMonths: input.joinMonths,
  });
}
