import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RegistrationMatriculaPayBundleQuote } from "@/components/register/RegistrationMatriculaPayBundleQuote";

// REGRESSION CHECK: the pay page lists quoted lines, included marks, and review copy.

const labels = {
  linesTitle: "Classes",
  included: "Included",
  pricePending: "Pending price",
  amountDue: "Amount due",
  review: "Wait for our email.",
  nothingDue: "Nothing to pay now.",
  dropInDate: "Class date: {date}",
};

describe("RegistrationMatriculaPayBundleQuote", () => {
  it("lists quoted lines, included marks, and the amount due", () => {
    render(
      <RegistrationMatriculaPayBundleQuote
        locale="en"
        quote={{
          kind: "bundle",
          status: "priced",
          amountDue: 30000,
          currency: "CLP",
          classDate: null,
          lines: [
            { sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" },
            { sectionId: "w4", sectionName: "W4", amount: 0, state: "included" },
          ],
        }}
        labels={labels}
      />,
    );
    expect(screen.getByText("W1")).toBeInTheDocument();
    expect(screen.getByText("Included")).toBeInTheDocument();
    expect(screen.getByText("Amount due")).toBeInTheDocument();
  });

  it("shows the review message instead of a total", () => {
    render(
      <RegistrationMatriculaPayBundleQuote
        locale="en"
        quote={{
          kind: "bundle",
          status: "needs_review",
          amountDue: 0,
          currency: "CLP",
          classDate: null,
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 0, state: "needs_review" }],
        }}
        labels={labels}
      />,
    );
    expect(screen.getByText(labels.review)).toBeInTheDocument();
    expect(screen.getByText(labels.pricePending)).toBeInTheDocument();
    expect(screen.queryByText(labels.amountDue)).not.toBeInTheDocument();
  });

  it("shows the drop-in date and the nothing-due message", () => {
    render(
      <RegistrationMatriculaPayBundleQuote
        locale="en"
        quote={{
          kind: "drop_in",
          status: "priced",
          amountDue: 0,
          currency: "CLP",
          classDate: "2027-01-11",
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 0, state: "priced" }],
        }}
        labels={labels}
      />,
    );
    expect(screen.getByText("Class date: Monday, January 11")).toBeInTheDocument();
    expect(screen.getByText(labels.nothingDue)).toBeInTheDocument();
  });
});
