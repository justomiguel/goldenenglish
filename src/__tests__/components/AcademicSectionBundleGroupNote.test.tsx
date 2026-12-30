// REGRESSION CHECK: the fees note names the group and links to the pricing tab.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AcademicSectionBundleGroupNote } from "@/components/molecules/AcademicSectionBundleGroupNote";

describe("AcademicSectionBundleGroupNote", () => {
  it("shows the group name and the pricing link", () => {
    render(
      <AcademicSectionBundleGroupNote
        locale="en"
        cohortId="cohort"
        group={{ groupId: "workshops", groupName: "Talleres" }}
        sectionGroup="Price group: {name}"
        sectionNoGroup="This class has no price group."
        openPricing="Open the pricing tab"
      />,
    );
    expect(screen.getByText("Price group: Talleres")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the pricing tab" })).toHaveAttribute(
      "href",
      "/en/dashboard/admin/academic/cohort?tab=pricing",
    );
  });
});
