import { beforeEach, describe, expect, it, vi } from "vitest";
import { validNagoExtras } from "@/__tests__/lib/register/packs/nagoExtrasFixture";
import { loadStudentFicha } from "@/lib/students/ficha/loadStudentFicha";
import { loadStudentFichaSubject } from "@/lib/students/ficha/loadStudentFichaSubject";

const m = vi.hoisted(() => ({
  pack: vi.fn(),
  isAdmin: vi.fn(),
  from: vi.fn(),
  supabaseError: vi.fn(),
  exception: vi.fn(),
  denied: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(async () => ({ from: m.from })) }));
vi.mock("@/lib/auth/resolveIsAdminSession", () => ({ resolveIsAdminSession: m.isAdmin }));
vi.mock("@/lib/register/packs/resolveActiveRegistrationExtrasPack", () => ({
  resolveActiveRegistrationExtrasPack: m.pack,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: m.supabaseError,
  logServerException: m.exception,
  logServerAuthzDenied: m.denied,
}));

type Reply = { data: unknown; error: unknown };

function student(over: Record<string, unknown> = {}) {
  return {
    role: "student",
    is_minor: false,
    first_name: "Ana",
    last_name: "Rojas",
    dni_or_passport: " 11.111.111-1 ",
    home_address_text: null,
    care_health_note: null,
    care_diet_note: null,
    student_ficha: null,
    student_ficha_updated_at: null,
    ...over,
  };
}

function database(opts: { profile?: Reply; links?: Reply; tutor?: Reply }) {
  const profile = opts.profile ?? { data: student(), error: null };
  const links = opts.links ?? { data: [], error: null };
  const tutor = opts.tutor ?? { data: null, error: null };
  m.from.mockImplementation((table: string) => ({
    select: () => ({
      eq: (_column: string, id: string) =>
        table === "tutor_student_rel"
          ? Promise.resolve(links)
          : { maybeSingle: async () => (id === "student-1" ? profile : tutor) },
    }),
  }));
}

const link = { data: [{ tutor_id: "tutor-1", relationship: " Madre " }], error: null };
const tutorRow = {
  data: { first_name: "Eva", last_name: "Soto", phone: " +56 9 1 ", dni_or_passport: "22" },
  error: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  m.pack.mockResolvedValue("martial_arts_uniform");
  m.isAdmin.mockResolvedValue(false);
  database({});
});

describe("loadStudentFichaSubject", () => {
  it("reads nothing when the institute has no ficha", async () => {
    m.pack.mockResolvedValue("none");
    expect(await loadStudentFichaSubject("student-1", "student-1")).toEqual({
      ok: false,
      code: "ficha_not_available",
    });
    expect(m.from).not.toHaveBeenCalled();
  });

  it("denies another account and returns no row", async () => {
    database({ links: link });
    expect(await loadStudentFichaSubject("stranger", "student-1")).toEqual({
      ok: false,
      code: "ficha_forbidden",
    });
    expect(m.denied).toHaveBeenCalledWith("loadStudentFichaSubject", {
      code: "ficha_forbidden",
      studentId: "student-1",
    });
  });

  it("denies an admin when the profile is not a student", async () => {
    m.isAdmin.mockResolvedValue(true);
    database({ profile: { data: student({ role: "teacher" }), error: null } });
    expect(await loadStudentFichaSubject("admin-1", "student-1")).toMatchObject({
      code: "ficha_forbidden",
    });
  });

  it.each([
    ["profile", { profile: { data: null, error: { message: "x" } } }],
    ["tutor links", { links: { data: null, error: { message: "x" } } }],
  ])("reports a failed read of the %s", async (_name, opts) => {
    database(opts);
    expect(await loadStudentFichaSubject("student-1", "student-1")).toEqual({
      ok: false,
      code: "ficha_read_failed",
    });
    expect(m.supabaseError).toHaveBeenCalled();
  });

  it("grants the linked tutor", async () => {
    database({ links: link });
    expect(await loadStudentFichaSubject("tutor-1", "student-1")).toMatchObject({
      ok: true,
      access: "edit",
      viewerRole: "parent",
    });
  });
});

describe("loadStudentFicha", () => {
  it("prefills an adult student as signer", async () => {
    expect(await loadStudentFicha("student-1", "student-1")).toEqual({
      kind: "ready",
      data: {
        studentId: "student-1",
        access: "edit",
        isMinor: false,
        ficha: null,
        updatedAt: null,
        tutorPrefill: null,
        signerPrefill: { name: "Rojas Ana", dni: "11.111.111-1" },
      },
    });
  });

  it("prefills the tutor for a minor", async () => {
    database({
      profile: { data: student({ is_minor: true }), error: null },
      links: link,
      tutor: tutorRow,
    });
    expect(await loadStudentFicha("tutor-1", "student-1")).toMatchObject({
      data: {
        tutorPrefill: { name: "Soto Eva", relationship: "Madre", phone: "+56 9 1" },
        signerPrefill: { name: "Soto Eva", dni: "22" },
      },
    });
  });

  it("gives a linked minor the ficha without tutor data", async () => {
    database({
      profile: {
        data: student({
          is_minor: true,
          student_ficha: validNagoExtras(),
          student_ficha_updated_at: "2027-01-02T00:00:00Z",
        }),
        error: null,
      },
      links: link,
      tutor: tutorRow,
    });
    expect(await loadStudentFicha("student-1", "student-1")).toMatchObject({
      data: {
        access: "read",
        ficha: validNagoExtras(),
        updatedAt: "2027-01-02T00:00:00Z",
        tutorPrefill: null,
        signerPrefill: { name: "", dni: "" },
      },
    });
  });

  it("treats an invalid stored value as empty", async () => {
    database({ profile: { data: student({ student_ficha: { pack: "nago" } }), error: null } });
    expect(await loadStudentFicha("student-1", "student-1")).toMatchObject({
      data: { ficha: null },
    });
  });

  it("keeps the form when the tutor read fails", async () => {
    database({
      profile: { data: student({ is_minor: true }), error: null },
      links: link,
      tutor: { data: null, error: { message: "x" } },
    });
    expect(await loadStudentFicha("tutor-1", "student-1")).toMatchObject({
      kind: "ready",
      data: { tutorPrefill: null },
    });
    expect(m.supabaseError).toHaveBeenCalledWith("loadStudentFicha:tutor", expect.anything(), {
      studentId: "student-1",
    });
  });

  it("hides the panel without access and shows a failed read", async () => {
    expect(await loadStudentFicha("stranger", "student-1")).toEqual({ kind: "hidden" });
    database({ profile: { data: null, error: { message: "x" } } });
    expect(await loadStudentFicha("student-1", "student-1")).toEqual({
      kind: "error",
      code: "ficha_read_failed",
    });
  });

  it("turns an exception into a coded error", async () => {
    m.pack.mockRejectedValue(new Error("down"));
    expect(await loadStudentFicha("student-1", "student-1")).toEqual({
      kind: "error",
      code: "ficha_read_failed",
    });
    expect(m.exception).toHaveBeenCalled();
  });
});
