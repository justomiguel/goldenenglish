import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingNagoFooter } from "@/variants/owned/nago/pieces/LandingNagoFooter";
import { mockBrandPublic } from "@/test/fixtures/mockBrandPublic";
import { marketingLandingCopy } from "@/lib/landing/mzLandingCopy";
import dictEs from "@/dictionaries/es.json";
import type { Dictionary } from "@/types/i18n";

const dict = dictEs as Dictionary;
const t = (path: string) => marketingLandingCopy(dict, "nago", path);

describe("LandingNagoFooter", () => {
  it("reads WhatsApp, Instagram, Facebook, and YouTube from brand", () => {
    render(
      <LandingNagoFooter
        dict={dict}
        brand={{
          ...mockBrandPublic,
          socialWhatsapp: "https://wa.me/56911112222",
          socialInstagram: "https://instagram.com/nago-real",
          socialFacebook: "https://facebook.com/nago-real",
          socialYoutube: "https://youtube.com/@nago-real",
          contactPhone: "+56 9 1111 2222",
        }}
        locale="es"
        t={t}
      />,
    );
    expect(screen.getByRole("link", { name: t("chrome.whatsappAria") })).toHaveAttribute(
      "href",
      "https://wa.me/56911112222",
    );
    expect(screen.getByRole("link", { name: t("chrome.instagramAria") })).toHaveAttribute(
      "href",
      "https://instagram.com/nago-real",
    );
    expect(screen.getByRole("link", { name: t("chrome.facebookAria") })).toHaveAttribute(
      "href",
      "https://facebook.com/nago-real",
    );
    expect(screen.getByRole("link", { name: t("chrome.youtubeAria") })).toHaveAttribute(
      "href",
      "https://youtube.com/@nago-real",
    );
    expect(screen.getByText("+56 9 1111 2222")).toBeInTheDocument();
    expect(screen.queryByText(t("contact.phoneDisplay"))).not.toBeInTheDocument();
  });

  it("hides the YouTube icon when the brand URL is empty", () => {
    render(
      <LandingNagoFooter
        dict={dict}
        brand={{ ...mockBrandPublic, socialYoutube: "" }}
        locale="es"
        t={t}
      />,
    );
    expect(screen.queryByRole("link", { name: t("chrome.youtubeAria") })).not.toBeInTheDocument();
  });
});
