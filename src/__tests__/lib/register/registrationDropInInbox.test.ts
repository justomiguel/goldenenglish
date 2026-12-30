/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  applyDropInInboxExclusion,
  DROP_IN_KEEP_OR,
  keepRegistrationInboxIntent,
} from "@/lib/register/registrationDropInInbox";

describe("registrationDropInInbox", () => {
  // REGRESSION CHECK: Null intent must stay in the inbox when drop-ins are excluded.
  it("keeps a null intent and drops only drop_in", () => {
    expect(keepRegistrationInboxIntent(null)).toBe(true);
    expect(keepRegistrationInboxIntent(undefined)).toBe(true);
    expect(keepRegistrationInboxIntent("reserve")).toBe(true);
    expect(keepRegistrationInboxIntent("drop_in")).toBe(false);
  });

  it("applies the PostgREST keep filter only when a plan is active", () => {
    const calls: string[] = [];
    const query = {
      or(filters: string) {
        calls.push(filters);
        return query;
      },
    };
    applyDropInInboxExclusion(query, false);
    expect(calls).toEqual([]);
    applyDropInInboxExclusion(query, true);
    expect(calls).toEqual([DROP_IN_KEEP_OR]);
    expect(DROP_IN_KEEP_OR).toContain("intent.is.null");
  });
});
