# Site contact data screen

## Understanding

- Staff need one admin screen to change public site contact data, including WhatsApp and social links.
- The canonical values live on the active theme. Today the brand layer stores `contact.email`, `contact.phone`, `contact.address`, `social.whatsapp`, `social.instagram`, `social.facebook`, `app.name`, and `app.logo.path`.
- Nago already shows a YouTube icon from dictionary copy. TikTok is already a valid theme override key. Neither key is a first-class brand field today.
- After this change, Instituto → Sitio opens **Datos del sitio**. One save writes the theme. A landing shows a social icon only when that network has a URL.

## Assumptions

- The institute admin is the person who changes WhatsApp and social links after launch.
- CentroListo keeps its tenant theme editor. That editor writes the same theme keys.
- Puesta en marcha stays for first-run and operational settings. Day-to-day contact and social edits use Datos del sitio.
- Mozarthitos admissions currently uses `https://wa.me/message/AIF6J7HA3KIDE1`. If `social.whatsapp` is set, admissions links use that value. If it is empty, the current admissions URL stays so the live site does not go blank.
- The social catalog for this change is Instagram, Facebook, YouTube, TikTok, and WhatsApp. LinkedIn and X stay out unless a later request names them.
- `social.youtube` and `social.tiktok` default to empty. They do not inherit a Golden English URL.

## Decisions

- Add `/dashboard/admin/site-data` as the staff screen.
- Reuse `genericSiteContactPatch` for email, phone, address, WhatsApp, and Instagram. Extend the same patch with Facebook, YouTube, TikTok, and the public name.
- Add `social.youtube` and `social.tiktok` to `SYSTEM_PROPERTIES_DEFAULTS`, `BrandPublic`, `BRAND_LITERAL_KEYS`, and `hideUnsetGenericContact`.
- Logo upload reuses the existing brand-asset action and `InlineUploadProgressBar`.
- Public landings read `getBrandForRequest()` / `BrandPublic`. They do not read WhatsApp, phone, email, address, or social URLs from dictionaries.
- A shared helper builds the list of social links that have a URL. Each landing keeps its own chrome and renders that list with the matching icon.
- JSON-LD `sameAs` includes every set social URL except WhatsApp.
- No new table. No new env var.
- After approval, write an ADR for the new brand keys and the public `sameAs` contract.

## Screen

Route: `/{locale}/dashboard/admin/site-data`

Hub: Instituto → Sitio. Label: **Datos del sitio**. Place it above Sitio público and Puesta en marcha.

Fields:

1. Public name
2. Logo
3. Email
4. Phone
5. Address
6. WhatsApp (number or `wa.me` URL)
7. Instagram (handle or URL)
8. Facebook (handle or URL)
9. YouTube (handle or URL)
10. TikTok (handle or URL)

A blank contact or social field clears that key. An invalid email, phone, WhatsApp, Instagram, Facebook, YouTube, or TikTok does not save. Each failure shows its own sentence and a stable code.

The page is `noindex`. It shows the host logo through the admin shell.

`GenericSiteContactForm` on the generic CMS editor and on CentroListo writes the same social keys, including YouTube and TikTok. If this change edits that form, each failure uses its own sentence and code.

## Public read path

These surfaces must read brand contact and brand social URLs:

- Nago footer, convert block, and contact catalog keys used as live hrefs
- Liora header and footer
- Mi Mundo header and footer
- Mozarthitos contact Instagram, phone, and admissions WhatsApp, with the empty-value fallback above
- Espacio Zenit footer
- Matiss footer
- Classic `LandingFooter` and `LandingFooterPwa`
- Generic landing contact rows

Generic landings already read brand contact. Do not add a second contact source.

Dictionary keys may keep labels and aria text. They must not remain the live WhatsApp URL, phone number, or social URL.

## Social icons on the landing

A landing shows a social icon only when that network has a non-empty brand URL.

| Network | Theme key | Icon |
|---|---|---|
| Instagram | `social.instagram` | `BrandInstagramIcon` |
| Facebook | `social.facebook` | `BrandFacebookIcon` |
| YouTube | `social.youtube` | custom SVG in `BrandSocialIcons` |
| TikTok | `social.tiktok` | custom SVG in `BrandSocialIcons` |
| WhatsApp | `social.whatsapp` | existing WhatsApp glyph on that landing |

Rules:

1. An empty URL hides that icon. The landing does not show a placeholder icon.
2. If every social URL is empty, the landing hides the social icon row.
3. Each icon is a link with an `aria-label` from the dictionaries.
4. Icon targets stay at least 44px on public landings.
5. Classic desktop footer and PWA footer use the same brand list. Desktop may keep a text label next to the icon. PWA keeps the icon and the accessible name.
6. Exclusive landings keep their current icon chrome. They switch the href source to brand values and add YouTube and TikTok when those URLs exist.
7. Matiss currently prints an Instagram handle as text. After this change it shows the Instagram icon when the URL is set, plus any other set social icons.
8. Mozarthitos Instagram currently comes from the dictionary. After this change it comes from `brand.socialInstagram`. Other set social icons appear in the same contact block.

WhatsApp stays a contact field on Datos del sitio. Landings that already show a WhatsApp icon keep that icon when the URL is set.

## Surfaces (Web vs PWA)

The admin screen is **Tier B — desktop-only (no PWA tree)**. Use the existing admin shell. Controls stay at least 44px tall on narrow admin viewports.

Public landings are Tier A.

- Classic marketing: Web uses `LandingFooter`. PWA uses `LandingFooterPwa` through `LandingSurfaceGate`. Both read the same `BrandPublic` social fields and hide empty networks.
- Nago, Liora, Mi Mundo, Mozarthitos, Espacio Zenit, and Matiss use one public footer or contact block with safe-area padding. They do not have a separate PWA social tree. Shared loaders stay `getBrandForRequest()`.
- Do not add a PWA-only social field.

Existing PWA tests for classic footer social links stay in the test plan. Exclusive landing tests that assert a social href stay in the test plan.

## Auth, audit, errors

- `assertAdmin` on the page and on the save action.
- Save writes `site_themes.properties` for the active theme, then `revalidatePath` and `router.refresh()`.
- `recordSystemAudit` after a successful save. Payload: theme id and the keys that changed. No secrets.
- Discriminated errors: `email`, `phone`, `whatsapp`, `instagram`, `facebook`, `youtube`, `tiktok`, `name`, `unauthorized`, `forbidden`, `not_found`, `save_failed`. Copy in `en.json`, `es.json`, and `pt.json`. Unknown codes show the raw code.
- Server logs use `[ge:server]`, scope `saveSiteContactData`, and the same code.

## Tours and analytics

- Add a screen tour for `/site-data` and a `listTourRuntimeChecks` row.
- Extend `pathnameToEntity` for the new admin route.
- Update the Instituto hub tests.

## Tests

- Patch builder: valid WhatsApp number becomes a `wa.me` URL; invalid WhatsApp returns `whatsapp`. Valid YouTube and TikTok handles become URLs. Invalid YouTube returns `youtube`. Invalid TikTok returns `tiktok`. A blank social field writes an empty string.
- Social list helper: only networks with a URL appear. An empty brand yields an empty list.
- Screen: loads current theme values; save calls the action; a known error code renders its sentence; an unknown code renders the raw code.
- Nago footer: WhatsApp, Instagram, Facebook, and YouTube hrefs come from brand. An empty YouTube URL hides the YouTube icon.
- Liora footer: empty brand WhatsApp does not fall back to the dictionary URL. A set TikTok URL shows the TikTok icon.
- Mi Mundo footer: phone and email come from brand. Empty Facebook hides the Facebook icon.
- Mozarthitos contact: Instagram comes from brand. A set brand WhatsApp replaces the admissions constant.
- Classic `LandingFooter` and `LandingFooterPwa`: a set YouTube URL shows the YouTube icon. An empty Instagram URL hides Instagram.
- JSON-LD `sameAs` includes YouTube and TikTok when those URLs are set.

## Out of scope

- WhatsApp Cloud API credentials for class reminders.
- CentroListo marketing pages.
- LinkedIn, X, and other networks outside the catalog above.
- A rewrite of Puesta en marcha.
- Moving legal name, tagline, colors, or billing into this screen.

## Done when

- Staff open Instituto → Sitio → Datos del sitio and change WhatsApp or a social link without opening Puesta en marcha.
- The public landing of that institute shows the new WhatsApp after save, with no dictionary edit.
- A landing shows an icon only for each social network that has a URL, and hides the icon when that URL is empty.
- Exclusive landings listed above no longer publish a dictionary WhatsApp, phone, or social URL as the live value.
- Tests named above pass.

## Manual QA (user)

- Change WhatsApp on one exclusive institute and one generic institute. Confirm the public header or footer link.
- Save Instagram and YouTube, leave TikTok empty. Confirm the landing shows Instagram and YouTube icons and hides TikTok.
- Clear every social URL. Confirm the social icon row disappears.
- Confirm Puesta en marcha still opens and still shows the same contact values.
