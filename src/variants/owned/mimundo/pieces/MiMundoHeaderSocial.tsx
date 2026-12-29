import type { Dictionary } from "@/types/i18n";
import { BrandSocialIconRow } from "@/components/molecules/BrandSocialIconRow";
import type { BrandSocialSource } from "@/lib/brand/brandSocialLinks";
import { landingSocialAria } from "@/lib/brand/landingSocialAria";
import { marketingLandingCopy } from "@/lib/landing/mzLandingCopy";

export function MiMundoHeaderSocial({
  brand,
  dict,
}: {
  brand: BrandSocialSource;
  dict: Dictionary;
}) {
  return (
    <div className="hidden md:flex">
      <BrandSocialIconRow
        brand={brand}
        labels={landingSocialAria(dict, {
          facebook: marketingLandingCopy(dict, "mm", "chrome.facebookAria"),
          instagram: marketingLandingCopy(dict, "mm", "chrome.instagramAria"),
        })}
        linkClassName="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--mm-green)] transition-colors hover:bg-[var(--mm-green)]/10"
        iconClassName="h-5 w-5"
      />
    </div>
  );
}
