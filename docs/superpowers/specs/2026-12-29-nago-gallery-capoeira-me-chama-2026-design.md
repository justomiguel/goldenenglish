# Nagô gallery — Capoeira Me Chama 2026

**Intent:** Add the WhatsApp photos and videos from `Projects/videos/projects/capoeira/fotos` as a new Nagô landing gallery event named Capoeira Me Chama 2026.

**Done when:** The gallery lists Capoeira Me Chama 2026 first, with 42 photos and 23 videos. A photo click opens that event’s carousel. A video click opens that event’s player. Conexión Internacional 2025 and Capoeira me chama 2022 stay on the page with the same files.

**Out of scope:** Hero, programs, mestre, and Nagô en acción photos. An admin upload screen. Replacing or deleting the 2022 or 2025 gallery files. Changing the gallery layout.

## Surfaces (Web vs PWA)

Tier A public landing. One shared organism, `NagoLandingGallery`. No separate PWA tree. `NagoGalleryEventGroups` maps `NAGO_GALLERY_EVENT_IDS`, so a new id appears on `web-desktop`, `web-mobile`, and `pwa-mobile`. Controls stay at least 44px tall. Shared catalog helpers keep the same return shape, so the lightbox and the video band keep working.

## Source

Folder: `/Users/justo.vargas/Projects/videos/projects/capoeira/fotos`.

- 42 JPEG photos. Sizes: 1600×1200 (23), 2560×1440 (17), 1200×1600 (2).
- 23 MP4 videos, H.264. Portrait clips near 474×850. Landscape clips at 848×474, 848×480, or 1024×576.
- Source total is about 196 MB.

## Files

Destination: `public/images/nago/galeria/capoeira-me-chama-2026/`.

1. Sort photos by WhatsApp filename timestamp, then by the `(n)` suffix. Write `01.jpg` … `42.jpg`.
2. If a photo’s long side is above 1600, scale it so the long side is 1600. Keep the aspect ratio. Write JPEG.
3. Sort videos the same way. Write `v01.mp4` … `v23.mp4`. Keep the source frames. Do not upscale.
4. Write a poster JPEG for each video: `v01.jpg` … `v23.jpg`. Take the frame at 0.5 s, or at the midpoint when the clip is shorter than 1 s.
5. Record each file’s width and height in the catalog after the write.

## Catalog and copy

- Event id: `capoeira-me-chama-2026`.
- `NAGO_GALLERY_EVENT_IDS` order: `capoeira-me-chama-2026`, `conexion-internacional-2025`, `capoeira-me-chama-2022`.
- Copy key: `events.capoeiraMeChama2026`. The visible title is `Capoeira Me Chama 2026` in `en.json`, `es.json`, and `pt.json`.
- Add `nago.galeria.events.capoeiraMeChama2026` to `landingNagoCatalog.ts`.
- Split photo size tables out of `nagoGalleryCatalog.ts` so that file stays at or under 250 lines. Put the 2026 video rows in `nagoGalleryCapoeira2026Videos.ts`.

## Tests

- Catalog: three event ids in the new order. 2026 has 42 photos and 23 videos. 2025 still has 41 photos. 2022 still has 52 photos and 34 videos.
- Gallery organism: three event headings. Nine photo preview buttons. Six video preview tiles (3 for 2026 and 3 for 2022).
- CMS catalog: the new copy key resolves in `es`, `en`, and `pt`.

## Risks

The repo already holds about 285 MB of 2022 gallery video. This change adds about 196 MB of source media, smaller after photo resize. Git stores the new files with the rest of `public/images/nago/galeria/`.

The working tree already has other WIP, including the site contact data screen. This change does not edit those files. A later commit asks before mixing that WIP.

`NagoLandingGallery.test.tsx` counts preview buttons. The new event raises those counts. Update that test with the catalog.

## Manual QA (user)

Open the Nagô home gallery. Confirm Capoeira Me Chama 2026 is the first group, with three photos and a video strip. Open one photo and one video. Confirm the 2025 and 2022 groups still open.
