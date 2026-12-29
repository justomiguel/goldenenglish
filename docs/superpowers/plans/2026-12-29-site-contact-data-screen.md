# Site contact data screen

Spec: `docs/superpowers/specs/2026-12-29-site-contact-data-screen-design.md`

ADR: `docs/adr/2026-12-29-site-contact-data-and-social-icons.md`

## Order

1. Write failing tests for URL helpers, the contact patch, and the social-link list.
2. Implement those pure modules.
3. Add `social.youtube` and `social.tiktok` to defaults, `BrandPublic`, hide-unset, and JSON-LD `sameAs`.
4. Write failing tests for the admin screen, hub row, and save action.
5. Implement `/dashboard/admin/site-data`, the hub entry, i18n, tour, and analytics entity.
6. Switch exclusive and classic landings to brand contact and social icons.
7. Run the named Vitest files. Check the admin screen in the browser when a local server is available.

## Layers

- Pure: `src/lib/pulsar/freeSiteShare.ts`, `src/lib/landing/genericSiteContactPatch.ts`, `src/lib/brand/brandSocialLinks.ts`
- Brand: `systemPropertiesDefaults.ts`, `src/lib/brand/server.ts`
- Action: `src/app/[locale]/dashboard/admin/site-data/actions.ts`
- UI: `src/components/dashboard/admin/site-data/`
- Landings: Nago, Liora, Mi Mundo, Mozarthitos, Espacio Zenit, Matiss, classic footer Web + PWA, generic contact
- Copy: `en.json`, `es.json`, `pt.json`
- Changelog: `supabase/pulsar-migrations/065_site_contact_data_changelog.sql`

## Surfaces

Admin screen: Tier B desktop-only.

Public landings: classic Web footer and PWA footer share the same brand social list. Exclusive landings keep one footer with safe-area padding.

## Tests

Follow the spec test list. Each new test file runs alone.
