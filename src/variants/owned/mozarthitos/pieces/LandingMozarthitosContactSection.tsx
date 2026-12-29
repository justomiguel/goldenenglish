import Link from "next/link";
import { Images, MessageCircle } from "lucide-react";
import type { BrandPublic } from "@/lib/brand/server";
import type { Dictionary } from "@/types/i18n";
import type { MarketingLandingBrand } from "@/lib/landing/mzLandingCopy";
import { BrandSocialIconRow } from "@/components/molecules/BrandSocialIconRow";
import { landingSocialAria } from "@/lib/brand/landingSocialAria";
import { MozarthitosReveal } from "@/variants/owned/mozarthitos/pieces/MozarthitosReveal";
import { MozarthitosFaqAccordion } from "@/variants/owned/mozarthitos/pieces/MozarthitosFaqAccordion";
import { MOZARTHITOS_ADMISSION_WHATSAPP_URL } from "@/variants/owned/mozarthitos/pieces/mozarthitosAdmissionWhatsApp";
import { PublicContactForm } from "@/components/molecules/PublicContactForm";
import { marketingLandingCopy } from "@/lib/landing/mzLandingCopy";

export interface LandingMozarthitosContactSectionProps {
  dict: Dictionary;
  locale: string;
  brand?: BrandPublic;
  igUrl?: string;
  marketingBrand?: MarketingLandingBrand;
}

export function LandingMozarthitosContactSection({
  dict,
  locale,
  brand,
  igUrl = "",
  marketingBrand = "mz",
}: LandingMozarthitosContactSectionProps) {
  const phoneDisplay = brand?.contactPhone?.trim() ?? "";
  const brandWhatsapp = brand?.socialWhatsapp?.trim() ?? "";
  const instagram = brand
    ? (brand.socialInstagram?.trim() ?? "")
    : igUrl.trim();
  const phoneHref =
    marketingBrand === "mz"
      ? brandWhatsapp || MOZARTHITOS_ADMISSION_WHATSAPP_URL
      : `tel:${phoneDisplay.replace(/[^\d+]/gu, "").trim() || "#"}`;
  const socialBrand = brand ?? {
    socialInstagram: instagram,
    socialFacebook: "",
    socialYoutube: "",
    socialTiktok: "",
    socialWhatsapp: brandWhatsapp,
  };

  return (
    <section
      id="contacto"
      className="mz-contact-surface relative z-[13] scroll-mt-[max(6rem,env(safe-area-inset-top)+5rem)] -mt-8 rounded-t-[28px] px-[max(1rem,env(safe-area-inset-left))] pb-[max(4rem,env(safe-area-inset-bottom))] pt-12 shadow-[0_-20px_50px_rgb(0_0_0_/14%)] sm:-mt-10 sm:rounded-t-[36px] md:-mt-14 md:rounded-t-[48px] md:pb-24 md:pt-20 lg:px-6"
    >
      <div className="relative z-[2] mx-auto flex max-w-6xl flex-col gap-10 sm:gap-12">
        {marketingBrand === "mz" ? (
          <div className="mz-public-sheet rounded-[28px] p-6 text-[var(--color-foreground)] shadow-[0_18px_50px_rgb(0_0_0_/28%)] sm:p-8">
            <h2 className="text-2xl font-semibold text-[var(--color-foreground)]">
              {dict.publicAnswers.pageTitle}
            </h2>
            <div className="mt-2">
              <MozarthitosFaqAccordion
                items={dict.publicAnswers.kinds.mozarthitos.items}
                questionLevel="h3"
              />
            </div>
          </div>
        ) : null}
        <div className="grid gap-10 sm:gap-12 md:grid-cols-2 md:gap-20">
        <MozarthitosReveal preset="contactColLeft" className="min-w-0 space-y-6 sm:space-y-8">
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/70 sm:text-xs sm:tracking-[0.22em]">
              {marketingLandingCopy(dict, marketingBrand, "nav.contacto")}
            </p>
            <h2 className="mz-section-heading mt-2 text-balance text-[clamp(1.75rem,4vw+0.75rem,3.25rem)] md:text-5xl">
              {marketingLandingCopy(dict, marketingBrand, "contact.title")}
            </h2>
            <p className="mt-3 text-base text-white/90 sm:mt-4 sm:text-lg">
              {marketingLandingCopy(dict, marketingBrand, "contact.subtitle")}
            </p>
          </div>
          {phoneDisplay ? (
            <Link
              href={phoneHref}
              className="inline-flex min-h-[48px] flex-wrap items-center gap-2 break-all text-base font-semibold text-white underline-offset-4 hover:underline sm:break-normal sm:text-lg"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-5 w-5 shrink-0 text-white" aria-hidden />
              {phoneDisplay}
            </Link>
          ) : null}
          <div className="space-y-3">
            <p className="text-base font-semibold text-white/95">
              {marketingLandingCopy(dict, marketingBrand, "contact.instagramTitle")}
            </p>
            {instagram ? (
              <Link
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] w-full max-w-md items-center justify-center gap-2 rounded-full bg-[var(--mz-white)] px-6 py-3 text-sm font-bold text-[var(--mz-pink)] shadow-[0_10px_26px_rgb(0_0_0_/18%)] transition-colors hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--mz-yellow)] sm:w-auto"
              >
                <Images className="h-4 w-4 shrink-0" aria-hidden />
                {marketingLandingCopy(dict, marketingBrand, "contact.instagramCta")}
              </Link>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <BrandSocialIconRow
                brand={{ ...socialBrand, socialInstagram: "" }}
                labels={landingSocialAria(dict)}
                linkClassName="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15 text-white"
              />
            </div>
          </div>
        </MozarthitosReveal>
        <MozarthitosReveal preset="contactColRight">
          <div className="mz-public-sheet rounded-[28px] p-6 text-[var(--color-foreground)] shadow-[0_18px_50px_rgb(0_0_0_/28%)] sm:p-8">
            <PublicContactForm locale={locale} labels={dict.publicContact} embedded />
          </div>
          <div className="mz-contact-hint-card mt-6 p-5 text-sm leading-relaxed text-white sm:p-7 md:p-9 md:text-base">
            <p>{marketingLandingCopy(dict, marketingBrand, "contact.formHint")}</p>
          </div>
        </MozarthitosReveal>
        </div>
      </div>
    </section>
  );
}
