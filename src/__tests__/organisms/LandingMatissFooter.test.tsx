import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingMatissFooter } from "@/variants/owned/matiss/footer/v1/Web";
import { mockBrandPublic } from "@/test/fixtures/mockBrandPublic";
import { dictEn } from "@/test/dictEn";

describe("LandingMatissFooter", () => {
  it("shows the Instagram icon when the brand URL is set", () => {
    render(
      <LandingMatissFooter
        dict={dictEn}
        brand={{ ...mockBrandPublic, socialInstagram: "https://instagram.com/matiss.studio" }}
        locale="en"
        links={[]}
      />,
    );
    expect(screen.getByRole("link", { name: dictEn.landing.social.instagramAria })).toHaveAttribute(
      "href",
      "https://instagram.com/matiss.studio",
    );
    expect(screen.queryByText("matiss.studio")).not.toBeInTheDocument();
  });
});
