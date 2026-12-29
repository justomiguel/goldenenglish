# Nagô gallery — Capoeira Me Chama 2026

Spec: `docs/superpowers/specs/2026-12-29-nago-gallery-capoeira-me-chama-2026-design.md`

## Steps

1. Update catalog, gallery, and CMS tests so they fail until the 2026 event exists.
2. Copy and prepare the 42 photos and 23 videos into `public/images/nago/galeria/capoeira-me-chama-2026/`. Record width and height after the write.
3. Split photo size tables out of `nagoGalleryCatalog.ts`. Add the 2026 event, photos, and videos. Keep the file at or under 250 lines.
4. Add `events.capoeiraMeChama2026` in `en.json`, `es.json`, and `pt.json`. Add the CMS key in `landingNagoCatalog.ts`.
5. Run the targeted Vitest files. Open the Nagô gallery and check the new group plus the two older groups.

## Surfaces

Tier A public landing. Shared `NagoLandingGallery`. No PWA tree change.

## Out of this plan

Hero and program photos. Admin upload. Other WIP already in the tree.
