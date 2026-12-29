# Site contact data and social icons

## Context

Public contact and social URLs already live on the active theme. Staff had no single obvious screen for those values. Several exclusive landings still published WhatsApp, phone, or social URLs from dictionaries. YouTube and TikTok were not first-class brand fields.

## Decision

- Staff edit name, logo, contact, WhatsApp, Instagram, Facebook, YouTube, and TikTok on `/dashboard/admin/site-data`.
- The save writes `site_themes.properties` for the active theme.
- `BrandPublic` exposes `socialYoutube` and `socialTiktok`.
- A landing shows a social icon only when that network has a URL.
- JSON-LD `sameAs` lists every set social URL except WhatsApp.

## Options considered

- Keep Puesta en marcha as the only editor. Rejected: staff cannot find WhatsApp there.
- Keep dictionary social URLs as a fallback. Rejected: a blank theme field would still publish an old URL.
- Add LinkedIn and X in the same change. Rejected: the approved catalog is Instagram, Facebook, YouTube, TikTok, and WhatsApp.

## Consequences

- Empty YouTube and TikTok defaults hide those icons until staff save a URL.
- Mozarthitos admissions keeps `wa.me/message/AIF6J7HA3KIDE1` only when `social.whatsapp` is empty.
- Tests cover the patch, the social list, the admin screen errors, and landing icon visibility.
- A successful save writes `recordSystemAudit` with the theme id and the changed keys.
