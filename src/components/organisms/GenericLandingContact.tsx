import { Mail, MapPin, Phone } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BrandSocialGlyph } from "@/components/atoms/BrandSocialGlyph";
import type { BrandSocialNetwork } from "@/lib/brand/brandSocialLinks";
import {
  emailHref,
  facebookUrl,
  instagramUrl,
  phoneHref,
  tiktokUrl,
  whatsappUrl,
  youtubeUrl,
} from "@/lib/pulsar/freeSiteShare";

export interface GenericLandingContactValue {
  email: string;
  phone: string;
  address: string;
  whatsapp: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  tiktok?: string;
}

export interface GenericLandingContactLabels {
  email: string;
  phone: string;
  address: string;
  whatsapp: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  tiktok?: string;
  mapTitle?: string;
  formName?: string;
  formEmail?: string;
  formPhone?: string;
  formMessage?: string;
  formSuccess?: string;
  formPreview?: string;
  formQuota?: string;
  formInvalid?: string;
  formPersist?: string;
  formUnavailable?: string;
  mailSubject?: string;
}

type ContactRow = {
  key: string;
  href: string;
  text: string;
  label: string;
  icon?: LucideIcon;
  network?: BrandSocialNetwork;
};

function row(
  key: string,
  href: string | null,
  text: string,
  label: string,
  extra: { icon?: LucideIcon; network?: BrandSocialNetwork },
): ContactRow | null {
  if (!href || !text.trim()) return null;
  return { key, href, text, label, ...extra };
}

export function GenericLandingContact({
  contact,
  labels,
}: {
  contact?: GenericLandingContactValue;
  labels?: GenericLandingContactLabels;
}) {
  if (!contact || !labels) return null;
  const rows = [
    row("email", emailHref(contact.email), contact.email, labels.email, { icon: Mail }),
    row("phone", phoneHref(contact.phone), contact.phone, labels.phone, { icon: Phone }),
    row("whatsapp", whatsappUrl(contact.whatsapp), labels.whatsapp, labels.whatsapp, { network: "whatsapp" }),
    row("instagram", instagramUrl(contact.instagram ?? ""), labels.instagram ?? "", labels.instagram ?? "", { network: "instagram" }),
    row("facebook", facebookUrl(contact.facebook ?? ""), labels.facebook ?? "", labels.facebook ?? "", { network: "facebook" }),
    row("youtube", youtubeUrl(contact.youtube ?? ""), labels.youtube ?? "", labels.youtube ?? "", { network: "youtube" }),
    row("tiktok", tiktokUrl(contact.tiktok ?? ""), labels.tiktok ?? "", labels.tiktok ?? "", { network: "tiktok" }),
    contact.address.trim()
      ? { key: "address", href: "", text: contact.address, label: labels.address, icon: MapPin }
      : null,
  ].filter((item) => item !== null);
  if (rows.length === 0) return null;

  return (
    <ul className="mt-10 space-y-2">
      {rows.map((item) => {
        const Icon = item.icon;
        const body = (
          <>
            {item.network ? (
              <BrandSocialGlyph network={item.network} className="h-4 w-4" />
            ) : Icon ? (
              <Icon className="h-4 w-4" aria-hidden />
            ) : null}
            <span>{item.text}</span>
          </>
        );
        return (
          <li key={item.key}>
            {item.href ? (
              <a
                href={item.href}
                className="inline-flex min-h-11 items-center gap-2 text-base text-[var(--color-foreground)]"
              >
                {body}
              </a>
            ) : (
              <p className="inline-flex min-h-11 items-center gap-2 text-base text-[var(--color-foreground)]">
                {body}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
