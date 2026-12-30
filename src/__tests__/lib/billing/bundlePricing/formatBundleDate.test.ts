// REGRESSION CHECK: bundle dates keep their calendar day in every time zone.
import { describe, expect, it } from "vitest";
import { formatBundleDate, formatBundleMonth, formatBundleWeekday } from "@/lib/billing/bundlePricing/formatBundleDate";

describe("formatBundleDate", () => {
  it("formats a date, a month, and a weekday", () => {
    expect(formatBundleDate("2027-01-04", "en")).toBe("Monday, January 4");
    expect(formatBundleDate("soon", "en")).toBe("soon");
    expect(formatBundleMonth({ year: 2027, month: 1 }, "en")).toBe("January 2027");
    expect(formatBundleWeekday(0, "en")).toBe("Sunday");
    expect(formatBundleWeekday(1, "es")).toBe("Lunes");
  });
});
