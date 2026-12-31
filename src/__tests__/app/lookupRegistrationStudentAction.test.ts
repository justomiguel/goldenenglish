import { beforeEach, describe, expect, it, vi } from "vitest";

const lookupRegistrationStudent = vi.hoisted(() => vi.fn());
const checkRegistrationLookupRateLimit = vi.hoisted(() => vi.fn());
const logServerWarn = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "9.9.9.9, 1.1.1.1" }),
}));
vi.mock("@/lib/register/lookupRegistrationStudent", () => ({ lookupRegistrationStudent }));
vi.mock("@/lib/register/registrationLookupRateLimit", () => ({ checkRegistrationLookupRateLimit }));
vi.mock("@/lib/tenant/tenantRequestContext", () => ({
  resolveRequestTenant: async () => ({ slug: "demo" }),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerWarn }));

import { lookupRegistrationStudentAction } from "@/app/[locale]/register/lookupRegistrationStudentAction";

describe("lookupRegistrationStudentAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRegistrationLookupRateLimit.mockReturnValue(true);
    lookupRegistrationStudent.mockResolvedValue({ ok: true, found: false });
  });

  it("limits by the first forwarded IP and the institute", async () => {
    await lookupRegistrationStudentAction("12345678");
    expect(checkRegistrationLookupRateLimit).toHaveBeenCalledWith({ ip: "9.9.9.9", tenantSlug: "demo" });
    expect(lookupRegistrationStudent).toHaveBeenCalledWith("12345678");
  });

  it("returns lookup_rate_limited and skips the database", async () => {
    checkRegistrationLookupRateLimit.mockReturnValue(false);
    expect(await lookupRegistrationStudentAction("12345678")).toEqual({
      ok: false,
      code: "lookup_rate_limited",
    });
    expect(lookupRegistrationStudent).not.toHaveBeenCalled();
    expect(JSON.stringify(logServerWarn.mock.calls)).toContain("lookup_rate_limited");
    expect(JSON.stringify(logServerWarn.mock.calls)).not.toContain("12345678");
  });
});
