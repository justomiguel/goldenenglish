import type { BrandPublic } from "@/lib/brand/server";
import type { Dictionary } from "@/types/i18n";
import type { LandingMediaMap } from "@/lib/cms/resolveLandingMedia";
import { resolveLandingImageSrcForTheme } from "@/lib/cms/resolveLandingMedia";
import { MozarthitosSiteHeader } from "@/variants/owned/mozarthitos/pieces/MozarthitosSiteHeader";
import { LandingMozarthitosSections } from "@/variants/owned/mozarthitos/pieces/LandingMozarthitosSections";
import { MozarthitosFontRoot } from "@/variants/owned/mozarthitos/pieces/MozarthitosFontRoot";
import { mzLandingCopy } from "@/lib/landing/mzLandingCopy";

interface LandingMainSectionsMozarthitosProps {
  dict: Dictionary;
  brand: BrandPublic;
  locale: string;
  sessionEmail?: string | null;
  mediaMap?: LandingMediaMap;
  blogEnabled?: boolean;
  merchEnabled?: boolean;
}

export function LandingMainSectionsMozarthitos({
  dict,
  brand,
  locale,
  sessionEmail,
  mediaMap,
  blogEnabled = false,
  merchEnabled = false,
}: LandingMainSectionsMozarthitosProps) {
  const logoSrc = resolveLandingImageSrcForTheme("mozarthitos", "inicio", "1.png", mediaMap);

  return (
    <MozarthitosFontRoot>
      <main className="relative overflow-x-hidden">
        <MozarthitosSiteHeader
          locale={locale}
          logoSrc={logoSrc}
          logoAlt={brand.logoAlt}
          logoWidth={1024}
          logoHeight={303}
          dict={dict}
          sessionEmail={sessionEmail ?? null}
          showBlogLink={blogEnabled}
          blogLabel={blogEnabled ? dict.blog.list.title : undefined}
          showShopLink={merchEnabled}
          shopLabel={merchEnabled ? dict.shop.catalog.title : undefined}
          showEventsLink
          eventsLabel={dict.events.public.title}
          labels={{
            inicio: mzLandingCopy(dict, "nav.inicio"),
            quienes: mzLandingCopy(dict, "nav.quienes"),
            cursos: mzLandingCopy(dict, "nav.cursos"),
            sedes: mzLandingCopy(dict, "nav.sedes"),
            contacto: mzLandingCopy(dict, "nav.contacto"),
            openMenu: mzLandingCopy(dict, "chrome.openMenu"),
            closeMenu: mzLandingCopy(dict, "chrome.closeMenu"),
          }}
        />
        <LandingMozarthitosSections dict={dict} locale={locale} mediaMap={mediaMap} siteBrand={brand} />
      </main>
    </MozarthitosFontRoot>
  );
}
