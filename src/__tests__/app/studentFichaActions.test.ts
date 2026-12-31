import { beforeEach, describe, expect, it, vi } from "vitest";
import { validNagoExtras } from "@/__tests__/lib/register/packs/nagoExtrasFixture";
import { saveStudentFichaAction } from "@/app/[locale]/dashboard/profile/studentFichaActions";

const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  subject: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  revalidate: vi.fn(),
  warn: vi.fn(),
  denied: vi.fn(),
  dbError: vi.fn(),
  exception: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/audit", () => ({ auditIdentityAction: m.audit }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: { getUser: m.getUser } })),
}));
vi.mock("@/lib/students/ficha/loadStudentFichaSubject", () => ({
  loadStudentFichaSubject: m.subject,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: m.warn,
  logServerAuthzDenied: m.denied,
  logSupabaseClientError: m.dbError,
  logServerActionException: m.exception,
}));

const studentId = "3f0e8a52-6d0b-4b6e-9f39-6f6f0a3c1d11";

function request(over: Record<string, unknown> = {}) {
  return { locale: "es", studentId, protocolAccepted: true, ficha: validNagoExtras(), ...over };
}

function subject(row: Record<string, unknown> = {}, over: Record<string, unknown> = {}) {
  return {
    ok: true,
    admin: { from: () => ({ update: m.update }) },
    row: { is_minor: false, student_ficha: null, ...row },
    tutorLinks: [],
    access: "edit",
    viewerRole: "student",
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.getUser.mockResolvedValue({ data: { user: { id: "viewer-1" } } });
  m.subject.mockResolvedValue(subject());
  m.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
});

describe("saveStudentFichaAction", () => {
  it("saves the ficha, stamps the acceptance, and fills blank profile fields", async () => {
    expect(await saveStudentFichaAction(request())).toEqual({ ok: true });
    const patch = m.update.mock.calls[0][0];
    expect(patch.student_ficha_updated_by).toBe("viewer-1");
    expect(patch.student_ficha.protocol.acceptedAt).toBe(patch.student_ficha_updated_at);
    expect(patch.home_address_text).toBe("Av. Principal 100, Santiago");
    expect(m.revalidate.mock.calls.flat()).toEqual([
      "/es/dashboard/profile",
      "/es/dashboard/parent/child/edit",
      `/es/dashboard/admin/users/${studentId}`,
    ]);
  });

  it("audits booleans and no health text", async () => {
    await saveStudentFichaAction(request());
    const { afterValues } = m.audit.mock.calls[0][0];
    expect(Object.values(afterValues).every((value) => typeof value === "boolean")).toBe(true);
  });

  it("keeps the first acceptance date for the same signer", async () => {
    const stored = validNagoExtras();
    m.subject.mockResolvedValue(subject({ student_ficha: stored }));
    await saveStudentFichaAction(request({ ficha: validNagoExtras({ commune: "Ñuñoa" }) }));
    const saved = m.update.mock.calls[0][0].student_ficha;
    expect(saved.commune).toBe("Ñuñoa");
    expect(saved.protocol.acceptedAt).toBe(stored.protocol.acceptedAt);
  });

  it("stamps a new date for another signer", async () => {
    const stored = validNagoExtras();
    m.subject.mockResolvedValue(subject({ student_ficha: stored }));
    await saveStudentFichaAction(
      request({
        ficha: { ...stored, protocol: { ...stored.protocol, signerName: "Otra Persona" } },
      }),
    );
    const patch = m.update.mock.calls[0][0];
    expect(patch.student_ficha.protocol.acceptedAt).toBe(patch.student_ficha_updated_at);
  });

  it.each([
    ["required", { nationality: "" }, "ficha_field_required", "nationality"],
    ["conditional", { hasAllergies: true, allergiesDetail: "" }, "ficha_field_required", "allergiesDetail"],
    ["too long", { commune: "x".repeat(81) }, "ficha_field_too_long", "commune"],
    ["invalid", { healthInsurance: "none" }, "ficha_field_invalid", "healthInsurance"],
  ])("names the field: %s", async (_name, over, code, field) => {
    const result = await saveStudentFichaAction(
      request({ ficha: { ...validNagoExtras(), ...over } }),
    );
    expect(result).toEqual({ ok: false, code, field });
    expect(m.warn).toHaveBeenCalledWith("saveStudentFichaAction", { code, field, studentId });
    expect(m.update).not.toHaveBeenCalled();
  });

  it("requires the school of a minor", async () => {
    m.subject.mockResolvedValue(subject({ is_minor: true }));
    expect(
      await saveStudentFichaAction(request({ ficha: { ...validNagoExtras(), school: "" } })),
    ).toEqual({ ok: false, code: "ficha_field_required", field: "school" });
  });

  it("requires the protocol", async () => {
    expect(await saveStudentFichaAction(request({ protocolAccepted: false }))).toEqual({
      ok: false,
      code: "ficha_protocol_required",
    });
  });

  it("rejects a malformed request before the session check", async () => {
    expect(await saveStudentFichaAction({ studentId: "x" })).toEqual({
      ok: false,
      code: "ficha_invalid_request",
    });
    expect(m.getUser).not.toHaveBeenCalled();
  });

  it("rejects a missing session", async () => {
    m.getUser.mockResolvedValue({ data: { user: null } });
    expect(await saveStudentFichaAction(request())).toMatchObject({ code: "ficha_session_missing" });
    expect(m.subject).not.toHaveBeenCalled();
  });

  it("rejects no access and a read-only minor", async () => {
    m.subject.mockResolvedValue({ ok: false, code: "ficha_forbidden" });
    expect(await saveStudentFichaAction(request())).toMatchObject({ code: "ficha_forbidden" });
    m.subject.mockResolvedValue(subject({ is_minor: true }, { access: "read" }));
    expect(await saveStudentFichaAction(request())).toMatchObject({ code: "ficha_minor_read_only" });
    expect(m.update).not.toHaveBeenCalled();
  });

  it("reports a failed write and an exception with the same code", async () => {
    m.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: { message: "x" } }) });
    expect(await saveStudentFichaAction(request())).toMatchObject({ code: "ficha_save_failed" });
    expect(m.audit).not.toHaveBeenCalled();
    m.subject.mockRejectedValue(new Error("down"));
    expect(await saveStudentFichaAction(request())).toMatchObject({ code: "ficha_save_failed" });
    expect(m.exception).toHaveBeenCalled();
  });
});
