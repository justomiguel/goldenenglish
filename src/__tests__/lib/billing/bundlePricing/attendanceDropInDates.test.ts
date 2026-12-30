// REGRESSION CHECK: the attendance drop-in list starts on the first shown date.
import { describe, expect, it } from "vitest";
import { attendanceDropInFrom } from "@/lib/billing/bundlePricing/attendanceDropInDates";

describe("attendanceDropInFrom", () => {
  it("uses the earliest matrix day", () => {
    expect(attendanceDropInFrom(["2027-01-11", "2027-01-04"], "2027-01-12")).toBe("2027-01-04");
  });

  it("falls back to today", () => {
    expect(attendanceDropInFrom(undefined, "2026-12-30")).toBe("2026-12-30");
    expect(attendanceDropInFrom(["2027-01-04"], "2026-12-30")).toBe("2026-12-30");
  });
});
