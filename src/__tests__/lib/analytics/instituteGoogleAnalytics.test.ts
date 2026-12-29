import { describe, expect, it } from "vitest";
import { isInstitutePublicGaPath } from "@/lib/analytics/instituteGoogleAnalytics";

// REGRESSION CHECK: Institute dashboards must stay out of marketing page views.

describe("isInstitutePublicGaPath", () => {
  it("keeps public pages and drops the dashboard", () => {
    expect(isInstitutePublicGaPath("/es")).toBe(true);
    expect(isInstitutePublicGaPath("/es/register")).toBe(true);
    expect(isInstitutePublicGaPath("/es/login")).toBe(true);
    expect(isInstitutePublicGaPath("/es/dashboard")).toBe(false);
    expect(isInstitutePublicGaPath("/es/dashboard/admin")).toBe(false);
    expect(isInstitutePublicGaPath("/pt/dashboard/parent")).toBe(false);
  });
});
