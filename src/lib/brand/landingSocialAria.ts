import type { BrandSocialNetwork } from "@/lib/brand/brandSocialLinks";
import type { Dictionary } from "@/types/i18n";

/** Chrome aria text when the landing has it; otherwise the shared social labels. */
export function landingSocialAria(
  dict: Dictionary,
  chrome?: Partial<Record<BrandSocialNetwork, string>>,
): Record<BrandSocialNetwork, string> {
  const social = dict.landing.social;
  return {
    instagram: chrome?.instagram?.trim() || social.instagramAria,
    facebook: chrome?.facebook?.trim() || social.facebookAria,
    youtube: chrome?.youtube?.trim() || social.youtubeAria,
    tiktok: chrome?.tiktok?.trim() || social.tiktokAria,
    whatsapp: chrome?.whatsapp?.trim() || social.whatsappAria,
  };
}
