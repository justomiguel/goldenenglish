// REGRESSION CHECK: a known load code shows its sentence and the code.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { dictEn } from "@/test/dictEn";
import { StudentBundleAgreementLoadError } from "@/components/dashboard/StudentBundleAgreementLoadError";

describe("StudentBundleAgreementLoadError", () => {
  it("shows the sentence and the code", () => {
    render(
      <StudentBundleAgreementLoadError
        code="bundle_quote_unavailable"
        errors={dictEn.bundlePricing.errors}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      dictEn.bundlePricing.errors.codes.bundle_quote_unavailable,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("bundle_quote_unavailable");
  });
});
