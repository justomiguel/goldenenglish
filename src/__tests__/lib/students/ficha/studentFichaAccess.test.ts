import { describe, expect, it } from "vitest";
import { resolveStudentFichaAccess } from "@/lib/students/ficha/studentFichaAccess";

const nobody = {
  isAdmin: false,
  isLinkedTutor: false,
  isStudentThemselves: false,
  isMinor: false,
  hasTutor: false,
};

describe("resolveStudentFichaAccess", () => {
  it.each([
    ["an admin edits", { isAdmin: true }, { access: "edit", role: "admin" }],
    ["a linked tutor edits", { isLinkedTutor: true, hasTutor: true, isMinor: true }, { access: "edit", role: "parent" }],
    ["an adult student edits", { isStudentThemselves: true }, { access: "edit", role: "student" }],
    ["a minor with a tutor reads", { isStudentThemselves: true, isMinor: true, hasTutor: true }, { access: "read", role: "student" }],
    ["a minor without a tutor edits", { isStudentThemselves: true, isMinor: true }, { access: "edit", role: "student" }],
    ["another account has no access", { hasTutor: true, isMinor: true }, null],
  ])("%s", (_name, facts, expected) => {
    expect(resolveStudentFichaAccess({ ...nobody, ...facts })).toEqual(expected);
  });
});
