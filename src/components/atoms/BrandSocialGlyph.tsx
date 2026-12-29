import {
  BrandFacebookIcon,
  BrandInstagramIcon,
  BrandTiktokIcon,
  BrandWhatsappIcon,
  BrandYoutubeIcon,
} from "@/components/atoms/BrandSocialIcons";
import type { BrandSocialNetwork } from "@/lib/brand/brandSocialLinks";

export function BrandSocialGlyph({
  network,
  className,
}: {
  network: BrandSocialNetwork;
  className?: string;
}) {
  if (network === "instagram") return <BrandInstagramIcon className={className} />;
  if (network === "facebook") return <BrandFacebookIcon className={className} />;
  if (network === "youtube") return <BrandYoutubeIcon className={className} />;
  if (network === "tiktok") return <BrandTiktokIcon className={className} />;
  return <BrandWhatsappIcon className={className} />;
}
