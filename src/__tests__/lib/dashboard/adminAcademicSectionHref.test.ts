import { describe, expect, it } from "vitest";
import { adminAcademicSectionHref } from "@/lib/dashboard/adminAcademicSectionHref";

// REGRESSION CHECK: client components build this link without the server loader.
describe("adminAcademicSectionHref", () => {
  it("links to the section inside its cohort", () => {
    expect(adminAcademicSectionHref("es", { id: "s1", cohortId: " c1 " })).toBe(
      "/es/dashboard/admin/academic/c1/s1",
    );
  });

  it("returns null without a cohort", () => {
    expect(adminAcademicSectionHref("es", { id: "s1", cohortId: null })).toBeNull();
  });
});
