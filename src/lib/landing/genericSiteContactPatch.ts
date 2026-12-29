import {
  emailHref,
  facebookUrl,
  instagramUrl,
  normalizeAddress,
  normalizePhone,
  phoneHref,
  tiktokUrl,
  whatsappUrl,
  youtubeUrl,
} from "@/lib/pulsar/freeSiteShare";

export type GenericSiteContactInput = {
  email: string;
  phone: string;
  address: string;
  whatsapp: string;
  instagram: string;
  facebook?: string;
  youtube?: string;
  tiktok?: string;
  name?: string;
};

export type GenericSiteContactPatchResult =
  | { ok: true; patch: Record<string, string> }
  | {
      ok: false;
      errorCode:
        | "email"
        | "phone"
        | "whatsapp"
        | "instagram"
        | "facebook"
        | "youtube"
        | "tiktok"
        | "name";
    };

const MAX_NAME = 80;

function socialValue(
  raw: string | undefined,
  parse: (value: string) => string | null,
  errorCode: "whatsapp" | "instagram" | "facebook" | "youtube" | "tiktok",
): { ok: true; value: string | undefined } | { ok: false; errorCode: typeof errorCode } {
  if (raw === undefined) return { ok: true, value: undefined };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: "" };
  const parsed = parse(trimmed);
  if (!parsed) return { ok: false, errorCode };
  return { ok: true, value: parsed };
}

/** Values the public page can render. A blank field clears that key. */
export function genericSiteContactPatch(input: GenericSiteContactInput): GenericSiteContactPatchResult {
  const email = input.email.trim();
  const phone = normalizePhone(input.phone);
  const address = normalizeAddress(input.address);
  if (email && !emailHref(email)) return { ok: false, errorCode: "email" };
  if (phone && !phoneHref(phone)) return { ok: false, errorCode: "phone" };

  const whatsapp = socialValue(input.whatsapp, whatsappUrl, "whatsapp");
  if (!whatsapp.ok) return whatsapp;
  const instagram = socialValue(input.instagram, instagramUrl, "instagram");
  if (!instagram.ok) return instagram;
  const facebook = socialValue(input.facebook, facebookUrl, "facebook");
  if (!facebook.ok) return facebook;
  const youtube = socialValue(input.youtube, youtubeUrl, "youtube");
  if (!youtube.ok) return youtube;
  const tiktok = socialValue(input.tiktok, tiktokUrl, "tiktok");
  if (!tiktok.ok) return tiktok;

  const patch: Record<string, string> = {
    "contact.email": email,
    "contact.phone": phone,
    "contact.address": address,
    "social.whatsapp": whatsapp.value ?? "",
    "social.instagram": instagram.value ?? "",
  };
  if (facebook.value !== undefined) patch["social.facebook"] = facebook.value;
  if (youtube.value !== undefined) patch["social.youtube"] = youtube.value;
  if (tiktok.value !== undefined) patch["social.tiktok"] = tiktok.value;
  if (input.name !== undefined) {
    const name = input.name.trim().slice(0, MAX_NAME);
    if (!name) return { ok: false, errorCode: "name" };
    patch["app.name"] = name;
  }
  return { ok: true, patch };
}
