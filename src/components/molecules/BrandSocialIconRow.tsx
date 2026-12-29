import { BrandSocialGlyph } from "@/components/atoms/BrandSocialGlyph";
import { brandSocialLinks, type BrandSocialNetwork, type BrandSocialSource } from "@/lib/brand/brandSocialLinks";

export function BrandSocialIconRow({
  brand,
  labels,
  linkClassName,
  iconClassName = "h-4 w-4",
}: {
  brand: BrandSocialSource;
  labels: Record<BrandSocialNetwork, string>;
  linkClassName: string;
  iconClassName?: string;
}) {
  const links = brandSocialLinks(brand);
  if (links.length === 0) return null;
  return (
    <>
      {links.map(({ network, href }) => (
        <a
          key={network}
          href={href}
          className={linkClassName}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={labels[network]}
        >
          <BrandSocialGlyph network={network} className={iconClassName} />
        </a>
      ))}
    </>
  );
}
