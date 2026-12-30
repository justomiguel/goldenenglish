// REGRESSION CHECK: the pricing tab appears only when the cohort owns the plan.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AcademicCohortDetailShell } from "@/components/organisms/AcademicCohortDetailShell";

const labels = {
  tablistAria: "Cohort workspace",
  overview: "Overview",
  overviewLead: "Headline metrics and lifecycle.",
  sections: "Sections",
  retention: "Retention alerts",
  retentionLead: "Retention lead.",
  transfers: "Transfer inbox",
  transfersLead: "Transfers lead.",
};

describe("AcademicCohortDetailShell", () => {
  it("selects overview by default and shows overview lead", () => {
    render(
      <AcademicCohortDetailShell
        labels={labels}
        overview={<div>Lifecycle content</div>}
        sections={<div>Sections content</div>}
        retention={<div>Retention panel</div>}
        transferInbox={<div>Transfers panel</div>}
      />,
    );
    expect(screen.getByRole("tablist", { name: labels.tablistAria })).toBeInTheDocument();
    expect(screen.getByText(labels.overviewLead)).toBeInTheDocument();
    expect(screen.getByText("Lifecycle content")).toBeInTheDocument();
    const overviewTab = screen.getByRole("tab", { name: labels.overview });
    expect(overviewTab).toHaveAttribute("aria-selected", "true");
  });

  it("starts on sections when defaultTab is sections", async () => {
    const user = userEvent.setup();
    render(
      <AcademicCohortDetailShell
        defaultTab="sections"
        labels={labels}
        overview={<div>Overview only</div>}
        sections={<div>Sections grid</div>}
        retention={<div>Retention panel</div>}
        transferInbox={<div>Transfers panel</div>}
      />,
    );
    expect(screen.getByRole("tab", { name: labels.sections })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Sections grid")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: labels.retention }));
    expect(screen.getByText("Retention panel")).toBeInTheDocument();
    expect(screen.getByText(labels.retentionLead)).toBeInTheDocument();
  });

  it("hides the pricing tab when the cohort has no plan panel", () => {
    render(
      <AcademicCohortDetailShell
        labels={labels}
        overview={<div>Lifecycle content</div>}
        sections={<div>Sections content</div>}
        retention={<div>Retention panel</div>}
        transferInbox={<div>Transfers panel</div>}
      />,
    );
    expect(screen.queryByRole("tab", { name: "Pricing" })).not.toBeInTheDocument();
  });

  it("shows the pricing tab when the plan panel is present", async () => {
    const user = userEvent.setup();
    render(
      <AcademicCohortDetailShell
        labels={{ ...labels, pricing: "Pricing", pricingLead: "Edit combined prices." }}
        overview={<div>Lifecycle content</div>}
        sections={<div>Sections content</div>}
        retention={<div>Retention panel</div>}
        transferInbox={<div>Transfers panel</div>}
        pricing={<div>Plan editor</div>}
      />,
    );
    await user.click(screen.getByRole("tab", { name: "Pricing" }));
    expect(screen.getByText("Plan editor")).toBeInTheDocument();
    expect(screen.getByText("Edit combined prices.")).toBeInTheDocument();
  });
});
