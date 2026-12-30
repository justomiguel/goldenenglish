/** @vitest-environment node */
// REGRESSION CHECK: copying a cohort writes academic_sections and never writes the bundle plan.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copyCohortSectionStructureAction } from "@/app/[locale]/dashboard/admin/academic/copyCohortSectionsActions";

const SRC = "00000000-0000-4000-8000-000000000001";
const TGT = "00000000-0000-4000-8000-000000000002";
const SRC_SECTION = "00000000-0000-4000-8000-000000000003";
const NEW_SECTION = "00000000-0000-4000-8000-000000000004";
const TEACHER = "00000000-0000-4000-8000-000000000006";

const tables: string[] = [];

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/[locale]/dashboard/admin/academic/revalidatePaths", () => ({
  revalidateAcademicSurfaces: vi.fn(),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({ recordSystemAudit: vi.fn() }));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerException: vi.fn() }));
vi.mock("@/lib/academics/commitSectionEnrollmentRpc", () => ({
  commitSectionEnrollmentRpc: vi.fn(),
}));
vi.mock("@/lib/dashboard/assertAdmin", () => ({
  assertAdmin: async () => ({ supabase: { from } }),
}));

let sectionSelects = 0;

function resultFor(table: string, op: string): { data: unknown; error: null } {
  if (table === "academic_cohorts") return { data: { id: table, archived_at: null }, error: null };
  if (table === "academic_sections" && op === "insert") return { data: { id: NEW_SECTION }, error: null };
  if (table === "academic_sections") {
    sectionSelects += 1;
    if (sectionSelects === 1) {
      return {
        data: [
          {
            id: SRC_SECTION,
            name: "A",
            teacher_id: TEACHER,
            schedule_slots: [],
            max_students: 12,
            starts_on: null,
            ends_on: null,
          },
        ],
        error: null,
      };
    }
    return { data: [], error: null };
  }
  return { data: [], error: null };
}

function from(table: string) {
  tables.push(table);
  let op = "select";
  const builder: Record<string, unknown> = {};
  const finish = () => Promise.resolve(resultFor(table, op));
  const chain = () => builder;
  builder.select = chain;
  builder.eq = chain;
  builder.is = chain;
  builder.order = chain;
  builder.insert = () => {
    op = "insert";
    return builder;
  };
  builder.single = finish;
  builder.maybeSingle = finish;
  builder.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
    finish().then(resolve, reject);
  return builder;
}

describe("copyCohortSectionStructureAction plan", () => {
  beforeEach(() => {
    sectionSelects = 0;
    tables.length = 0;
  });

  it("does not read or write cohort bundle plan tables", async () => {
    const result = await copyCohortSectionStructureAction({
      locale: "es",
      sourceCohortId: SRC,
      targetCohortId: TGT,
    });
    expect(result).toMatchObject({ ok: true, sectionsCopied: 1 });
    expect(tables).toContain("academic_sections");
    expect(tables.some((table) => table.startsWith("cohort_bundle_"))).toBe(false);
  });
});
