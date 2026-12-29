import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import dictEs from "@/dictionaries/es.json";
import type { Dictionary } from "@/types/i18n";
import { LandingMozarthitosContactSection } from "@/variants/owned/mozarthitos/pieces/LandingMozarthitosContactSection";
import { mockBrandPublic } from "@/test/fixtures/mockBrandPublic";
import { MOZARTHITOS_ADMISSION_WHATSAPP_URL } from "@/variants/owned/mozarthitos/pieces/mozarthitosAdmissionWhatsApp";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock("@/components/molecules/PublicContactForm", () => ({
  PublicContactForm: () => <form aria-label="contact-form" />,
}));

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
  }
});

const dict = dictEs as Dictionary;

describe("LandingMozarthitosContactSection brand contact", () => {
  it("reads Instagram from brand", () => {
    render(
      <LandingMozarthitosContactSection
        dict={dict}
        locale="es"
        brand={{
          ...mockBrandPublic,
          socialInstagram: "https://instagram.com/mz-real",
        }}
      />,
    );
    expect(
      screen.getByRole("link", { name: dict.landing.mz.contact.instagramCta }),
    ).toHaveAttribute("href", "https://instagram.com/mz-real");
  });

  it("uses brand WhatsApp when it is set", () => {
    render(
      <LandingMozarthitosContactSection
        dict={dict}
        locale="es"
        brand={{
          ...mockBrandPublic,
          contactPhone: "+56 9 1111 2222",
          socialWhatsapp: "https://wa.me/56911112222",
        }}
      />,
    );
    expect(screen.getByRole("link", { name: "+56 9 1111 2222" })).toHaveAttribute(
      "href",
      "https://wa.me/56911112222",
    );
  });

  it("keeps the admissions URL when brand WhatsApp is empty", () => {
    render(
      <LandingMozarthitosContactSection
        dict={dict}
        locale="es"
        brand={{ ...mockBrandPublic, contactPhone: "+56 9 5991 6314", socialWhatsapp: "" }}
      />,
    );
    expect(screen.getByRole("link", { name: "+56 9 5991 6314" })).toHaveAttribute(
      "href",
      MOZARTHITOS_ADMISSION_WHATSAPP_URL,
    );
  });
});
