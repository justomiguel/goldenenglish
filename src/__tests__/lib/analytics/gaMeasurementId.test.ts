import { describe, expect, it } from "vitest";
import { readGaMeasurementId } from "@/lib/analytics/gaMeasurementId";

// REGRESSION CHECK: A bad measurement id must not reach the gtag script URL.

describe("readGaMeasurementId", () => {
  it("accepts a GA4 measurement id", () => {
    expect(readGaMeasurementId("G-Q4S7X79P7H")).toBe("G-Q4S7X79P7H");
    expect(readGaMeasurementId("  G-ABC1234  ")).toBe("G-ABC1234");
  });

  it("rejects empty and injected values", () => {
    expect(readGaMeasurementId("")).toBeNull();
    expect(readGaMeasurementId("  ")).toBeNull();
    expect(readGaMeasurementId(null)).toBeNull();
    expect(readGaMeasurementId("G-ABC';alert(1)")).toBeNull();
    expect(readGaMeasurementId("UA-123")).toBeNull();
    expect(readGaMeasurementId("GTM-XXXX")).toBeNull();
  });
});
