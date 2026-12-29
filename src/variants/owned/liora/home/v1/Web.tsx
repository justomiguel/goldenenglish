"use client";

import { LandingLioraSections } from "@/variants/owned/liora/pieces/LandingLioraSections";
import { LioraRibbonOverlay } from "@/variants/owned/liora/pieces/LioraRibbonOverlay";
import { LioraSiteHeader } from "@/variants/owned/liora/pieces/LioraSiteHeader";
import type { LioraHomeProps } from "@/variants/owned/liora/home/v1/hostProps";

export function LandingLioraExperience({
  dict,
  brand,
  locale,
  sessionEmail,
  mediaMap,
  blogEnabled,
  merchEnabled,
  publicCtaMode,
  inscriptionsEnabled,
  eventsLabel,
  blogLabel,
  shopLabel,
  labels,
}: LioraHomeProps) {
  return (
    <main className="relative overflow-x-clip">
      <LioraSiteHeader
        locale={locale}
        brandName={brand.name}
        logoAlt={brand.logoAlt}
        dict={dict}
        sessionEmail={sessionEmail ?? null}
        showBlogLink={blogEnabled}
        blogLabel={blogLabel}
        showShopLink={merchEnabled}
        shopLabel={shopLabel}
        showEventsLink
        eventsLabel={eventsLabel}
        brand={brand}
        instagramUrl={brand.socialInstagram}
        whatsappUrl={brand.socialWhatsapp}
        labels={labels}
      />
      <LandingLioraSections
        dict={dict}
        brand={brand}
        locale={locale}
        mediaMap={mediaMap}
        publicCtaMode={publicCtaMode}
        inscriptionsEnabled={inscriptionsEnabled}
        sessionEmail={sessionEmail}
      />
      <LioraRibbonOverlay />
    </main>
  );
}

export default LandingLioraExperience;
