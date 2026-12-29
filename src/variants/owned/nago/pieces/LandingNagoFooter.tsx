import Link from "next/link";
import type { BrandPublic } from "@/lib/brand/server";
import type { Dictionary } from "@/types/i18n";
import { LanguageSwitcher } from "@/components/molecules/LanguageSwitcher";
import { BrandSocialIconRow } from "@/components/molecules/BrandSocialIconRow";
import { landingSocialAria } from "@/lib/brand/landingSocialAria";
import { resolveNagoLogo } from "@/variants/owned/nago/pieces/nagoLogo";
import { NagoReveal } from "@/variants/owned/nago/pieces/NagoReveal";
import { PUBLIC_MARKETING_CHROME_CLASS } from "@/lib/theme/publicExperienceNav";

interface LandingNagoFooterProps {
  dict: Dictionary;
  brand: BrandPublic;
  locale: string;
  t: (path: string) => string;
  sessionEmail?: string | null;
}

export function LandingNagoFooter({
  dict,
  brand,
  locale,
  t,
  sessionEmail = null,
}: LandingNagoFooterProps) {
  return (
    <footer className={`${PUBLIC_MARKETING_CHROME_CLASS} bg-[var(--nago-footer)] px-[max(1.25rem,env(safe-area-inset-left))] py-12 pb-[max(2rem,env(safe-area-inset-bottom))] pe-[max(1.25rem,env(safe-area-inset-right))] text-white`}>
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[1.1fr_1fr_1fr] md:items-start">
        <NagoReveal>
          <div className="flex flex-col items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveNagoLogo(brand)}
              alt={brand.logoAlt}
              className="nago-logo-knockout block h-24 w-auto max-w-[16rem] object-contain object-left sm:h-28 sm:max-w-[20rem]"
            />
            <p className="nago-display text-lg text-[var(--nago-heading-solid)]">Capoeira Nagô</p>
            <p className="flex items-center gap-2 text-sm text-[var(--nago-ink-muted)]">
              <span className="nago-br-dot" aria-hidden />
              {t("footer.location")}
              <span className="nago-cl-dot" aria-hidden />
            </p>
          </div>
        </NagoReveal>

        <NagoReveal>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--nago-gold)]">
              {t("footer.enlacesTitle")}
            </p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link href={`/${locale}#top`} className="hover:text-[var(--nago-gold)]">
                {t("nav.inicio")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}#clases`} className="hover:text-[var(--nago-gold)]">
                {t("nav.clases")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}#horarios`} className="hover:text-[var(--nago-gold)]">
                {t("nav.horarios")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}#nago`} className="hover:text-[var(--nago-gold)]">
                {t("nav.nago")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/events`} className="hover:text-[var(--nago-gold)]">
                {t("nav.eventos")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}#galeria`} className="hover:text-[var(--nago-gold)]">
                {t("nav.galeria")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}#contacto`} className="hover:text-[var(--nago-gold)]">
                {t("nav.contacto")}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/privacidad`} className="hover:text-[var(--nago-gold)]">
                {dict.privacy.footerLink}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/preguntas`} className="hover:text-[var(--nago-gold)]">
                {dict.publicAnswers.footerLink}
              </Link>
            </li>
            <li>
              <Link
                href={sessionEmail ? `/${locale}/dashboard` : `/${locale}/login`}
                className="hover:text-[var(--nago-gold)]"
              >
                {sessionEmail ? dict.nav.myPortal : dict.nav.login}
              </Link>
            </li>
          </ul>
          </div>
        </NagoReveal>

        <NagoReveal>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--nago-gold)]">
              {t("footer.siguenos")}
            </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <BrandSocialIconRow
              brand={brand}
              labels={landingSocialAria(dict, {
                instagram: t("chrome.instagramAria"),
                facebook: t("chrome.facebookAria"),
                youtube: t("chrome.youtubeAria"),
                whatsapp: t("chrome.whatsappAria"),
              })}
              linkClassName="nago-social-icon"
            />
          </div>
          {brand.contactPhone.trim() ? (
            <p className="mt-5 text-sm text-[var(--nago-ink-muted)]">{brand.contactPhone.trim()}</p>
          ) : null}
          </div>
        </NagoReveal>
      </div>

      <div className="mx-auto mt-10 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
        <LanguageSwitcher locale={locale} labels={dict.common.locale} variant="compactDark" />
        <a
          href={`/${locale}#top`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--nago-gold)]"
          aria-label={t("chrome.backToTop")}
        >
          ↑
        </a>
      </div>
      <p className="mx-auto mt-4 max-w-7xl text-xs text-neutral-500">
        © {new Date().getFullYear()} {brand.legalName} — {t("footer.rightsLine")}
      </p>
    </footer>
  );
}
