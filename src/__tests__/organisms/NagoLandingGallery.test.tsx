import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NagoLandingGallery } from "@/variants/owned/nago/pieces/NagoLandingGallery";
import { dictEn } from "@/test/dictEn";

vi.mock("next/image", () => ({
  default: (props: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src} alt={props.alt} />
  ),
}));

const g = dictEn.landing.nago.galeria;

describe("NagoLandingGallery", () => {
  it("keeps three events on the page with three photos each", () => {
    render(<NagoLandingGallery dict={dictEn} />);
    expect(screen.getByRole("heading", { name: g.events.capoeiraMeChama2026 })).toBeTruthy();
    expect(screen.getByRole("heading", { name: g.events.conexionInternacional2025 })).toBeTruthy();
    expect(screen.getByRole("heading", { name: g.events.capoeiraMeChama2022 })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /open photo/i })).toHaveLength(9);
    expect(screen.getAllByRole("button", { name: /play video/i })).toHaveLength(6);
    expect(screen.getAllByText(g.playVideo)).toHaveLength(6);
    expect(document.querySelector('img[src*="capoeira-me-chama-2026/04.jpg"]')).toBeNull();
    expect(document.querySelector('img[src*="conexion-internacional-2025/04.jpg"]')).toBeNull();
    expect(document.querySelector('img[src*="v04.jpg"]')).toBeNull();
    expect(document.querySelector('img[src*="nago-gal-01.png"]')).toBeNull();
  });

  it("opens a photo carousel and leaves the events on the page", async () => {
    const user = userEvent.setup();
    render(<NagoLandingGallery dict={dictEn} />);
    const chama2026 = document.querySelector('img[src*="capoeira-me-chama-2026/01.jpg"]');
    await user.click(chama2026!.closest("button")!);
    const dialog = screen.getByRole("dialog", { name: g.sectionTitle });
    expect(dialog.querySelector("img")?.getAttribute("src")).toContain(
      "capoeira-me-chama-2026/01.jpg",
    );
    await user.click(screen.getByRole("button", { name: g.carouselNext }));
    expect(dialog.querySelector("img")?.getAttribute("src")).toContain(
      "capoeira-me-chama-2026/02.jpg",
    );
    await user.click(screen.getByRole("button", { name: g.lightboxClose }));
    expect(screen.getByRole("heading", { name: g.events.capoeiraMeChama2022 })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /open photo/i })).toHaveLength(9);
  });

  it("opens a video without replacing the event groups", async () => {
    const user = userEvent.setup();
    render(<NagoLandingGallery dict={dictEn} />);
    const play2026 = g.previewOpenVideoAria
      .replace("{n}", "1")
      .replace("{event}", g.events.capoeiraMeChama2026);
    await user.click(screen.getByRole("button", { name: play2026 }));
    const dialog = screen.getByRole("dialog", { name: g.sectionTitle });
    expect(dialog.querySelector("video")?.getAttribute("src")).toContain(
      "capoeira-me-chama-2026/v01.mp4",
    );
    expect(screen.getByRole("slider", { name: g.seekVideo })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: g.lightboxClose }));
    expect(screen.getAllByRole("button", { name: /play video/i })).toHaveLength(6);
    expect(screen.getByRole("heading", { name: g.events.conexionInternacional2025 })).toBeTruthy();
  });
});
