import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/284_profiles_student_ficha.sql"),
  "utf8",
).replace(/--.*$/gm, "");

describe("284_profiles_student_ficha", () => {
  it("adds nullable columns only", () => {
    for (const column of ["student_ficha", "student_ficha_updated_at", "student_ficha_updated_by"]) {
      expect(sql).toMatch(new RegExp(`ADD COLUMN IF NOT EXISTS ${column} \\w+[,;]`));
    }
    expect(sql).not.toMatch(/\b(DROP|TRUNCATE|DELETE|NOT NULL)\b/i);
  });

  it("does not grant the columns to an API role", () => {
    expect(sql).not.toMatch(/\bGRANT\b/i);
  });

  it("blocks a linked minor and keeps the fields of migration 181", () => {
    for (const field of ["student_ficha", "care_health_note", "care_support_note", "first_name", "home_place_id"]) {
      expect(sql).toContain(`NEW.${field} IS DISTINCT FROM OLD.${field}`);
    }
  });
});
