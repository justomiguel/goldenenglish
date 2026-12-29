import type { BrandPublic } from "@/lib/brand/server";

export type BrandSocialNetwork =
  | "instagram"
  | "facebook"
  | "youtube"
  | "tiktok"
  | "whatsapp";

export type BrandSocialSource = Pick<
  BrandPublic,
  "socialInstagram" | "socialFacebook" | "socialYoutube" | "socialTiktok" | "socialWhatsapp"
>;

export type BrandSocialLink = {
  network: BrandSocialNetwork;
  href: string;
};

const ORDER: readonly BrandSocialNetwork[] = [
  "instagram",
  "facebook",
  "youtube",
  "tiktok",
  "whatsapp",
];

function hrefFor(brand: BrandSocialSource, network: BrandSocialNetwork): string {
  if (network === "instagram") return brand.socialInstagram?.trim() ?? "";
  if (network === "facebook") return brand.socialFacebook?.trim() ?? "";
  if (network === "youtube") return brand.socialYoutube?.trim() ?? "";
  if (network === "tiktok") return brand.socialTiktok?.trim() ?? "";
  return brand.socialWhatsapp?.trim() ?? "";
}

/** Social links that have a URL. Empty networks stay out of the list. */
export function brandSocialLinks(brand: BrandSocialSource): BrandSocialLink[] {
  return ORDER.flatMap((network) => {
    const href = hrefFor(brand, network);
    return href ? [{ network, href }] : [];
  });
}
