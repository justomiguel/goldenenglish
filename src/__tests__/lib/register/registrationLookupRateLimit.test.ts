import { describe, expect, it } from "vitest";
import {
  checkRegistrationLookupRateLimit,
  REGISTRATION_LOOKUP_RATE_LIMIT,
} from "@/lib/register/registrationLookupRateLimit";

const { MAX_LOOKUPS, WINDOW_MS } = REGISTRATION_LOOKUP_RATE_LIMIT;

describe("checkRegistrationLookupRateLimit", () => {
  it("blocks one IP after the budget and opens again after the window", () => {
    const store = new Map();
    let now = 1_000;
    const check = () =>
      checkRegistrationLookupRateLimit({ ip: "1.1.1.1", tenantSlug: "a", now: () => now, store });
    for (let i = 0; i < MAX_LOOKUPS; i += 1) expect(check()).toBe(true);
    expect(check()).toBe(false);
    now += WINDOW_MS;
    expect(check()).toBe(true);
  });

  it("counts each IP and each institute apart", () => {
    const store = new Map();
    const now = () => 1_000;
    for (let i = 0; i <= MAX_LOOKUPS; i += 1) {
      checkRegistrationLookupRateLimit({ ip: "1.1.1.1", tenantSlug: "a", now, store });
    }
    expect(checkRegistrationLookupRateLimit({ ip: "2.2.2.2", tenantSlug: "a", now, store })).toBe(true);
    expect(checkRegistrationLookupRateLimit({ ip: "1.1.1.1", tenantSlug: "b", now, store })).toBe(true);
  });

  it("drops expired buckets", () => {
    const store = new Map();
    checkRegistrationLookupRateLimit({ ip: "1.1.1.1", tenantSlug: "a", now: () => 0, store });
    checkRegistrationLookupRateLimit({ ip: "2.2.2.2", tenantSlug: "a", now: () => WINDOW_MS, store });
    expect(store.size).toBe(1);
  });
});
