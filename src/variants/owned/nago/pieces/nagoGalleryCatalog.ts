import { CAPOEIRA_ME_CHAMA_2022_VIDEOS } from "@/variants/owned/nago/pieces/nagoGalleryCapoeiraVideos";
import { CAPOEIRA_ME_CHAMA_2026_VIDEOS } from "@/variants/owned/nago/pieces/nagoGalleryCapoeira2026Videos";
import { nagoGalleryPublicUrl } from "@/variants/owned/nago/pieces/nagoGalleryImages";
import {
  CAPOEIRA_ME_CHAMA_2022_PHOTOS,
  CAPOEIRA_ME_CHAMA_2026_PHOTOS,
  CONEXION_INTERNACIONAL_2025_PHOTOS,
  type NagoGalleryPhotoSizeRow,
} from "@/variants/owned/nago/pieces/nagoGalleryPhotoSizes";

export const NAGO_GALLERY_EVENT_IDS = [
  "capoeira-me-chama-2026",
  "conexion-internacional-2025",
  "capoeira-me-chama-2022",
] as const;

export type NagoGalleryEventId = (typeof NAGO_GALLERY_EVENT_IDS)[number];

export type NagoGalleryFilterId = "all" | NagoGalleryEventId;

export const NAGO_GALLERY_FILTER_IDS = ["all", ...NAGO_GALLERY_EVENT_IDS] as const;

export const NAGO_GALLERY_EVENT_COPY: Record<NagoGalleryEventId, string> = {
  "capoeira-me-chama-2026": "events.capoeiraMeChama2026",
  "conexion-internacional-2025": "events.conexionInternacional2025",
  "capoeira-me-chama-2022": "events.capoeiraMeChama2022",
};

export type NagoGalleryImage = {
  eventId: NagoGalleryEventId;
  kind: "image";
  src: string;
  width: number;
  height: number;
};

export type NagoGalleryVideo = {
  eventId: NagoGalleryEventId;
  kind: "video";
  src: string;
  poster: string;
  width: number;
  height: number;
};

export type NagoGalleryItem = NagoGalleryImage | NagoGalleryVideo;

function imageRows(
  eventId: NagoGalleryEventId,
  rows: readonly NagoGalleryPhotoSizeRow[],
): NagoGalleryImage[] {
  return rows.map(([file, width, height]) => ({
    eventId,
    kind: "image",
    src: nagoGalleryPublicUrl(`${eventId}/${file}`),
    width,
    height,
  }));
}

type VideoRow = readonly [string, string, number, number];

function videoRows(eventId: NagoGalleryEventId, rows: readonly VideoRow[]): NagoGalleryVideo[] {
  return rows.map(([file, poster, width, height]) => ({
    eventId,
    kind: "video",
    src: nagoGalleryPublicUrl(`${eventId}/${file}`),
    poster: nagoGalleryPublicUrl(`${eventId}/${poster}`),
    width,
    height,
  }));
}

export const NAGO_GALLERY_ITEMS: readonly NagoGalleryItem[] = [
  ...imageRows("capoeira-me-chama-2026", CAPOEIRA_ME_CHAMA_2026_PHOTOS),
  ...videoRows("capoeira-me-chama-2026", CAPOEIRA_ME_CHAMA_2026_VIDEOS),
  ...imageRows("conexion-internacional-2025", CONEXION_INTERNACIONAL_2025_PHOTOS),
  ...imageRows("capoeira-me-chama-2022", CAPOEIRA_ME_CHAMA_2022_PHOTOS),
  ...videoRows("capoeira-me-chama-2022", CAPOEIRA_ME_CHAMA_2022_VIDEOS),
];

export function filterNagoGalleryItems<T extends { eventId: string }>(
  items: readonly T[],
  filter: "all" | string,
): readonly T[] {
  if (filter === "all") return items;
  return items.filter((item) => item.eventId === filter);
}

export function nagoGalleryItemsFor(filter: NagoGalleryFilterId): readonly NagoGalleryItem[] {
  return filterNagoGalleryItems(NAGO_GALLERY_ITEMS, filter);
}

export const NAGO_GALLERY_PREVIEW_COUNT = 3;

export function nagoGalleryImagesFor(eventId: NagoGalleryEventId): readonly NagoGalleryImage[] {
  return nagoGalleryItemsFor(eventId).filter((item): item is NagoGalleryImage => item.kind === "image");
}

export function nagoGalleryVideosFor(eventId: NagoGalleryEventId): readonly NagoGalleryVideo[] {
  return nagoGalleryItemsFor(eventId).filter((item): item is NagoGalleryVideo => item.kind === "video");
}

export function nagoGalleryPreviewItems(eventId: NagoGalleryEventId): readonly NagoGalleryImage[] {
  return nagoGalleryImagesFor(eventId).slice(0, NAGO_GALLERY_PREVIEW_COUNT);
}

export function nagoGalleryVideoPreviewItems(eventId: NagoGalleryEventId): readonly NagoGalleryVideo[] {
  return nagoGalleryVideosFor(eventId).slice(0, NAGO_GALLERY_PREVIEW_COUNT);
}
