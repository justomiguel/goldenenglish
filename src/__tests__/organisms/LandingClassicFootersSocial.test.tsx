import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LandingFooter } from "@/components/organisms/LandingFooter";
import { LandingFooterPwa } from "@/components/pwa/molecules/LandingFooterPwa";
import { mockBrandPublic } from "@/test/fixtures/mockBrandPublic";
import { dictEn } from "@/test/dictEn";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/components/molecules/LanguageSwitcher", () => ({
  LanguageSwitcher: () => <div data-testid="lang" />,
}));
vi.mock("@/components/molecules/SignOutButton", () => ({
  SignOutButton: () => <button type="button">logout</button>,
}));

describe("classic landing footers social icons", () => {
  it("LandingFooter shows YouTube when the URL is set and hides empty Instagram", () => {
    render(
      <LandingFooter
        dict={dictEn}
        brand={{
          ...mockBrandPublic,
          socialYoutube: "https://youtube.com/@club",
          socialInstagram: "",
        }}
        locale="en"
        sessionEmail={null}
      />,
    );
    expect(screen.getByRole("link", { name: dictEn.landing.social.youtubeAria })).toHaveAttribute(
      "href",
      "https://youtube.com/@club",
    );
    expect(
      screen.queryByRole("link", { name: dictEn.landing.social.instagramAria }),
    ).not.toBeInTheDocument();
  });

  it("LandingFooterPwa shows YouTube when the URL is set and hides empty Instagram", () => {
    render(
      <LandingFooterPwa
        dict={dictEn}
        brand={{
          ...mockBrandPublic,
          socialYoutube: "https://youtube.com/@club",
          socialInstagram: "",
        }}
        locale="en"
        sessionEmail={null}
      />,
    );
    expect(screen.getByRole("link", { name: dictEn.landing.social.youtubeAria })).toHaveAttribute(
      "href",
      "https://youtube.com/@club",
    );
    expect(
      screen.queryByRole("link", { name: dictEn.landing.social.instagramAria }),
    ).not.toBeInTheDocument();
  });
});
