import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RegistrationMatriculaPayQuoteBlock } from "@/components/register/RegistrationMatriculaPayQuoteBlock";
import type { RegistrationPayContext } from "@/lib/register/parseRegistrationPayContext";

// REGRESSION CHECK: a bundle pay page still shows a rejected gateway result.

const context: RegistrationPayContext = {
  firstName: "Ana",
  lastName: "Pérez",
  status: "new",
  intakeState: "awaiting_fee",
  feeCaptured: false,
  snapshotTotal: 30000,
  snapshotCurrency: "CLP",
  preferredSectionId: "w1",
  proposedSectionId: null,
  additionalSectionIds: [],
};

const labels = {
  title: "Pay",
  lead: "lead",
  full: "full",
  alreadyIn: "in",
  amount: "Enrollment",
  enrollmentKind: "Enrollment",
  noFee: "none",
  needsSection: "section",
  receiptPending: "receipt",
  captured: "paid",
  capturedFull: "full paid",
  noMethods: "none",
  contact: "Contact",
  whatsapp: "WhatsApp",
  noAlternatives: "none",
  gatewayRejected: "The payment was not confirmed.",
};

describe("RegistrationMatriculaPayQuoteBlock", () => {
  it("lists bundle lines and keeps a rejected gateway message", () => {
    render(
      <RegistrationMatriculaPayQuoteBlock
        locale="en"
        kind="pay"
        context={context}
        labels={labels}
        result="rejected"
        bundlePay={{
          kind: "bundle",
          status: "priced",
          amountDue: 30000,
          currency: "CLP",
          classDate: null,
          lines: [{ sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" }],
        }}
        bundleLabels={{
          linesTitle: "Classes",
          included: "Included",
          pricePending: "Pending price",
          amountDue: "Amount due",
          review: "Wait.",
          nothingDue: "Nothing due.",
          dropInDate: "Class date: {date}",
        }}
      />,
    );
    expect(screen.getByText("W1")).toBeInTheDocument();
    expect(screen.getByText(labels.gatewayRejected)).toBeInTheDocument();
  });
});
