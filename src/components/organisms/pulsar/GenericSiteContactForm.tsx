"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { mergeSiteThemePropertiesAction } from "@/app/[locale]/dashboard/admin/cms/siteThemeBasicsAction";
import { Button } from "@/components/atoms/Button";
import { genericSiteContactPatch } from "@/lib/landing/genericSiteContactPatch";
import { revealFailureCode } from "@/lib/errors/revealFailureCode";

const fieldClass =
  "mt-1 min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-base text-[var(--color-foreground)]";

export function GenericSiteContactForm({
  locale,
  themeId,
  properties,
  labels,
}: {
  locale: string;
  themeId: string;
  properties: Readonly<Record<string, string>>;
  labels: {
    title: string;
    lead: string;
    email: string;
    phone: string;
    whatsapp: string;
    address: string;
    instagram: string;
    facebook: string;
    youtube: string;
    tiktok: string;
    save: string;
    saved: string;
    errors: {
      email: string;
      phone: string;
      whatsapp: string;
      instagram: string;
      facebook: string;
      youtube: string;
      tiktok: string;
      name: string;
      unauthorized: string;
      forbidden: string;
      not_found: string;
      save_failed: string;
      unknown: string;
    };
  };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(code: string) {
    const sentence = labels.errors[code as keyof typeof labels.errors] ?? "";
    setError(revealFailureCode(sentence === labels.errors.unknown ? "" : sentence, code));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(null);
    const data = new FormData(event.currentTarget);
    const patch = genericSiteContactPatch({
      email: String(data.get("email") ?? ""),
      phone: String(data.get("phone") ?? ""),
      address: String(data.get("address") ?? ""),
      whatsapp: String(data.get("whatsapp") ?? ""),
      instagram: String(data.get("instagram") ?? ""),
      facebook: String(data.get("facebook") ?? ""),
      youtube: String(data.get("youtube") ?? ""),
      tiktok: String(data.get("tiktok") ?? ""),
    });
    if (!patch.ok) {
      setPending(false);
      fail(patch.errorCode);
      return;
    }
    const result = await mergeSiteThemePropertiesAction({
      id: themeId,
      locale,
      patch: patch.patch,
    });
    setPending(false);
    if (!result.ok) {
      fail(result.code === "persist_failed" ? "save_failed" : result.code);
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <h2 className="text-lg font-medium">{labels.title}</h2>
      <p className="text-sm text-[var(--color-muted-foreground)]">{labels.lead}</p>
      <Field id="site-email" name="email" label={labels.email} type="email" maxLength={200} defaultValue={properties["contact.email"] ?? ""} />
      <Field id="site-phone" name="phone" label={labels.phone} type="tel" maxLength={40} defaultValue={properties["contact.phone"] ?? ""} />
      <Field id="site-whatsapp" name="whatsapp" label={labels.whatsapp} maxLength={200} defaultValue={properties["social.whatsapp"] ?? ""} />
      <Field id="site-instagram" name="instagram" label={labels.instagram} maxLength={200} defaultValue={properties["social.instagram"] ?? ""} />
      <Field id="site-facebook" name="facebook" label={labels.facebook} maxLength={200} defaultValue={properties["social.facebook"] ?? ""} />
      <Field id="site-youtube" name="youtube" label={labels.youtube} maxLength={200} defaultValue={properties["social.youtube"] ?? ""} />
      <Field id="site-tiktok" name="tiktok" label={labels.tiktok} maxLength={200} defaultValue={properties["social.tiktok"] ?? ""} />
      <Field id="site-address" name="address" label={labels.address} maxLength={180} defaultValue={properties["contact.address"] ?? ""} />
      {saved ? <p className="text-sm text-[var(--color-foreground)]">{labels.saved}</p> : null}
      {error ? <p className="text-sm text-[var(--color-error)]">{error}</p> : null}
      <Button type="submit" isLoading={pending}>
        <Save className="h-4 w-4" aria-hidden />
        {labels.save}
      </Button>
    </form>
  );
}

function Field({
  id,
  name,
  label,
  defaultValue,
  type = "text",
  maxLength,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue: string;
  type?: string;
  maxLength: number;
}) {
  return (
    <label className="block text-sm font-semibold" htmlFor={id}>
      {label}
      <input id={id} name={name} type={type} maxLength={maxLength} defaultValue={defaultValue} className={fieldClass} />
    </label>
  );
}
