import { describe, expect, it } from "vitest";
import { brandSocialLinks } from "@/lib/brand/brandSocialLinks";
import { mockBrandPublic } from "@/test/fixtures/mockBrandPublic";

describe("brandSocialLinks", () => {
  it("returns only networks that have a URL", () => {
    const links = brandSocialLinks({
      ...mockBrandPublic,
      socialInstagram: "https://instagram.com/club",
      socialFacebook: "",
      socialYoutube: "https://youtube.com/@club",
      socialTiktok: "",
      socialWhatsapp: "https://wa.me/56911112222",
    });
    expect(links.map((link) => link.network)).toEqual(["instagram", "youtube", "whatsapp"]);
    expect(links[0]?.href).toBe("https://instagram.com/club");
  });

  it("returns an empty list when every social URL is empty", () => {
    expect(
      brandSocialLinks({
        ...mockBrandPublic,
        socialInstagram: "",
        socialFacebook: "",
        socialYoutube: "",
        socialTiktok: "",
        socialWhatsapp: "",
      }),
    ).toEqual([]);
  });
});
