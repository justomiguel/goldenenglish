import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LandingMimundoFooter } from "@/variants/owned/mimundo/pieces/LandingMimundoFooter";
import { mockBrandPublic } from "@/test/fixtures/mockBrandPublic";
import { dictEn } from "@/test/dictEn";
import { marketingLandingCopy } from "@/lib/landing/mzLandingCopy";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ""} />,
}));
vi.mock("@/components/molecules/LanguageSwitcher", () => ({
  LanguageSwitcher: () => <div data-testid="mm-lang-switcher" />,
}));

const t = (path: string) => marketingLandingCopy(dictEn, "mm", path);

describe("LandingMimundoFooter", () => {
  it("reads phone and email from brand", () => {
    render(
      <LandingMimundoFooter
        dict={dictEn}
        brand={{
          ...mockBrandPublic,
          contactPhone: "+56 9 2222 3333",
          contactEmail: "hola@mimundo.test",
          socialFacebook: "https://facebook.com/mimundo",
        }}
        locale="en"
        blogEnabled={false}
        merchEnabled={false}
      />,
    );
    expect(screen.getByText("+56 9 2222 3333")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "hola@mimundo.test" })).toHaveAttribute(
      "href",
      "mailto:hola@mimundo.test",
    );
    expect(screen.queryByText(t("contact.telefono"))).not.toBeInTheDocument();
  });

  it("hides the Facebook icon when the brand URL is empty", () => {
    render(
      <LandingMimundoFooter
        dict={dictEn}
        brand={{ ...mockBrandPublic, socialFacebook: "" }}
        locale="en"
        blogEnabled={false}
        merchEnabled={false}
      />,
    );
    expect(screen.queryByRole("link", { name: t("chrome.facebookAria") })).not.toBeInTheDocument();
  });
});
