import { describe, expect, it } from "vitest";
import { genericSiteContactPatch } from "@/lib/landing/genericSiteContactPatch";

describe("genericSiteContactPatch", () => {
  it("stores a phone, a WhatsApp link, an Instagram link, and an address", () => {
    const result = genericSiteContactPatch({
      email: "club@example.com",
      phone: "+56 9 1111 2222",
      address: "  Calle 1  ",
      whatsapp: "+56 9 1111 2222",
      instagram: "@club",
      facebook: "@club.sur",
      youtube: "@club.sur",
      tiktok: "@club.sur",
      name: "Club Sur",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.patch["contact.email"]).toBe("club@example.com");
    expect(result.patch["contact.phone"]).toBe("+56 9 1111 2222");
    expect(result.patch["contact.address"]).toBe("Calle 1");
    expect(result.patch["social.whatsapp"]).toBe("https://wa.me/56911112222");
    expect(result.patch["social.instagram"]).toBe("https://instagram.com/club");
    expect(result.patch["social.facebook"]).toBe("https://facebook.com/club.sur");
    expect(result.patch["social.youtube"]).toBe("https://youtube.com/@club.sur");
    expect(result.patch["social.tiktok"]).toBe("https://tiktok.com/@club.sur");
    expect(result.patch["app.name"]).toBe("Club Sur");
  });

  it("clears a blank field and rejects a bad WhatsApp value", () => {
    const cleared = genericSiteContactPatch({
      email: "",
      phone: "",
      address: "",
      whatsapp: "",
      instagram: "",
      facebook: "",
      youtube: "",
      tiktok: "",
    });
    expect(cleared).toEqual({
      ok: true,
      patch: {
        "contact.email": "",
        "contact.phone": "",
        "contact.address": "",
        "social.whatsapp": "",
        "social.instagram": "",
        "social.facebook": "",
        "social.youtube": "",
        "social.tiktok": "",
      },
    });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "",
        address: "",
        whatsapp: "",
        instagram: "",
        facebook: "",
        youtube: "",
        tiktok: "",
        name: "  ",
      }),
    ).toEqual({ ok: false, errorCode: "name" });
    expect(
      genericSiteContactPatch({
        email: "no",
        phone: "",
        address: "",
        whatsapp: "",
        instagram: "",
        facebook: "",
        youtube: "",
        tiktok: "",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "email" });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "",
        address: "",
        whatsapp: "no",
        instagram: "",
        facebook: "",
        youtube: "",
        tiktok: "",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "whatsapp" });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "abc",
        address: "",
        whatsapp: "",
        instagram: "",
        facebook: "",
        youtube: "",
        tiktok: "",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "phone" });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "",
        address: "",
        whatsapp: "",
        instagram: "bad handle!!",
        facebook: "",
        youtube: "",
        tiktok: "",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "instagram" });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "",
        address: "",
        whatsapp: "",
        instagram: "",
        facebook: "bad handle!!",
        youtube: "",
        tiktok: "",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "facebook" });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "",
        address: "",
        whatsapp: "",
        instagram: "",
        facebook: "",
        youtube: "bad handle!!",
        tiktok: "",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "youtube" });
    expect(
      genericSiteContactPatch({
        email: "",
        phone: "",
        address: "",
        whatsapp: "",
        instagram: "",
        facebook: "",
        youtube: "",
        tiktok: "bad handle!!",
        name: "",
      }),
    ).toEqual({ ok: false, errorCode: "tiktok" });
  });
});
