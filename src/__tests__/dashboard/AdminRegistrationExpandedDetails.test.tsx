import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dictEn } from "@/test/dictEn";
import { AdminRegistrationExpandedDetails } from "@/components/dashboard/AdminRegistrationExpandedDetails";
import type { AdminRegistrationRow } from "@/types/adminRegistration";
import { validNagoExtras } from "@/__tests__/lib/register/packs/nagoExtrasFixture";

const labels = dictEn.admin.registrations;

const row: AdminRegistrationRow = {
  id: "r1",
  first_name: "Ana",
  last_name: "Perez",
  dni: "40111222",
  email: "ana@example.com",
  phone: null,
  birth_date: "2015-03-04",
  level_interest: null,
  status: "contacted",
  created_at: "2026-08-01T10:00:00.000Z",
  tutor_name: "Marta Perez",
  tutor_dni: "20111222",
  tutor_email: "marta@example.com",
  tutor_phone: "+54 9 362 470-8145",
  tutor_relationship: "Madre",
  preferred_section_id: "sec-1",
  additionalSectionIds: [],
  existingStudentId: null,
  contacted_at: "2026-08-05T13:00:00.000Z",
  contacted_by: "admin-1",
  sourceSectionLinkId: null,
};

function renderInTable(ui: ReactNode) {
  return render(
    <table>
      <tbody>{ui}</tbody>
    </table>,
  );
}

describe("AdminRegistrationExpandedDetails", () => {
  it("shows the email that no longer has its own column", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={row}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName="Morning A1"
      />,
    );

    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
  });

  it("shows the full guardian block", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={row}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );

    expect(screen.getByText("Marta Perez")).toBeInTheDocument();
    expect(screen.getByText("marta@example.com")).toBeInTheDocument();
    expect(screen.getByText("20111222")).toBeInTheDocument();
    expect(screen.getByText("Madre")).toBeInTheDocument();
  });

  it("shows the preferred group when the section is known", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={row}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName="Morning A1"
      />,
    );

    expect(screen.getByText("Morning A1")).toBeInTheDocument();
  });

  it("falls back to the empty marker for fields the family left blank", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={{ ...row, tutor_name: null, tutor_email: null }}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );

    expect(screen.getAllByText(labels.emptyValue).length).toBeGreaterThan(0);
  });

  it("spans the whole table width so the panel is not squeezed into one column", () => {
    const { container } = renderInTable(
      <AdminRegistrationExpandedDetails
        row={row}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );

    expect(container.querySelector("td")).toHaveAttribute("colspan", "9");
  });

  it("hides the Nagô block when extras are empty", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={{ ...row, tenantExtras: {} }}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );
    expect(screen.queryByText(labels.nagoExtrasTitle)).not.toBeInTheDocument();
  });

  it("shows Nagô address when extras parse", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={{ ...row, tenantExtras: validNagoExtras() }}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );
    expect(screen.getByText(labels.nagoExtrasTitle)).toBeInTheDocument();
    expect(screen.getByText("Av. Principal 100")).toBeInTheDocument();
  });

  it("shows the privacy acceptance stamp when the public form recorded one", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={{
          ...row,
          privacy_accepted_at: "2026-08-29T16:00:00.000Z",
          privacy_policy_version: "2026-08-29",
        }}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );

    const stamp = new Date("2026-08-29T16:00:00.000Z").toLocaleString("en");
    expect(screen.getByText(labels.privacyAcceptedOn.replace("{date}", stamp))).toBeInTheDocument();
    expect(screen.getByText(labels.privacyPolicyVersion.replace("{version}", "2026-08-29"))).toBeInTheDocument();
  });

  it("hides the privacy stamp when the lead has no public acceptance", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={row}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
      />,
    );

    expect(screen.queryByText(/privacyPolicyVersion/i)).not.toBeInTheDocument();
    expect(screen.queryByText(labels.privacyPolicyVersion.replace("{version}", "2026-08-29"))).not.toBeInTheDocument();
  });

  // REGRESSION CHECK: A bundle lead must not show the legacy waive or assign controls.
  it("hides intake actions on a bundle lead", () => {
    renderInTable(
      <AdminRegistrationExpandedDetails
        row={{
          ...row,
          bundleSummary: {
            kind: "bundle",
            status: "priced",
            monthlyTotal: 80000,
            amountDue: 80000,
            currency: "CLP",
            reasons: [],
            notes: null,
            sectionIds: ["sec-1"],
            lines: [],
            agreedTotal: null,
            capturedAt: null,
            year: 2027,
            month: 1,
          },
        }}
        colSpan={9}
        locale="en"
        labels={labels}
        sectionName={null}
        onBusy={() => {}}
        onIntakeDone={() => {}}
      />,
    );
    expect(screen.queryByText(labels.intake.waive)).not.toBeInTheDocument();
    expect(screen.queryByText(labels.intake.assignSection)).not.toBeInTheDocument();
  });
});
