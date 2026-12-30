/** @vitest-environment node */
// REGRESSION CHECK: a teacher can mark attended or absent only on their section.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { markDropInAttendanceAction } from "@/app/[locale]/dashboard/teacher/sections/dropInAttendanceActions";

const getUser = vi.fn();
const resolveIsAdminSession = vi.fn();
const userIsSectionTeacherOrAssistant = vi.fn();
const moveDropInBooking = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: () => getUser() } }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: async () => ({}) }));
vi.mock("@/lib/auth/resolveIsAdminSession", () => ({
  resolveIsAdminSession: (...args: unknown[]) => resolveIsAdminSession(...args),
}));
vi.mock("@/lib/academics/userIsSectionTeacherOrAssistant", () => ({
  userIsSectionTeacherOrAssistant: (...args: unknown[]) => userIsSectionTeacherOrAssistant(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/moveDropInBooking", () => ({
  moveDropInBooking: (...args: unknown[]) => moveDropInBooking(...args),
}));
vi.mock("@/lib/audit/domainAudit", () => ({ auditSectionAction: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerActionException: vi.fn(),
  logServerAuthzDenied: vi.fn(),
}));

describe("markDropInAttendanceAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: "teacher" } } });
    resolveIsAdminSession.mockResolvedValue(false);
    userIsSectionTeacherOrAssistant.mockResolvedValue(true);
    moveDropInBooking.mockResolvedValue({ ok: true, from: "paid", sectionId: "w1" });
  });

  it("marks attended for a teacher of the section", async () => {
    await expect(
      markDropInAttendanceAction({
        locale: "en",
        bookingId: "b1",
        sectionId: "w1",
        to: "attended",
      }),
    ).resolves.toEqual({ ok: true });
    expect(moveDropInBooking).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ teacherOnly: true, to: "attended", sectionId: "w1" }),
    );
  });

  it("refuses a teacher of another section", async () => {
    userIsSectionTeacherOrAssistant.mockResolvedValueOnce(false);
    await expect(
      markDropInAttendanceAction({
        locale: "en",
        bookingId: "b1",
        sectionId: "w1",
        to: "absent",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_forbidden" });
  });
});
