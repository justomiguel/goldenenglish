"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { saveSiteContactDataAction } from "@/app/[locale]/dashboard/admin/site-data/actions";
import { Button } from "@/components/atoms/Button";
import { ADMIN_TOUR_ANCHORS } from "@/lib/admin-tutorials/selectors";
import { revealFailureCode } from "@/lib/errors/revealFailureCode";
import type { Dictionary } from "@/types/i18n";

const fieldClass =
  "mt-1 min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-base text-[var(--color-foreground)]";

export type SiteDataFormValues = {
  name: string;
  email: string;
  phone: string;
  address: string;
  whatsapp: string;
  instagram: string;
  facebook: string;
  youtube: string;
  tiktok: string;
};

export function SiteDataForm({
  locale,
  themeId,
  values,
  labels,
}: {
  locale: string;
  themeId: string;
  values: SiteDataFormValues;
  labels: Dictionary["dashboard"]["siteData"];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(null);
    const data = new FormData(event.currentTarget);
    const result = await saveSiteContactDataAction({
      locale,
      themeId,
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      phone: String(data.get("phone") ?? ""),
      address: String(data.get("address") ?? ""),
      whatsapp: String(data.get("whatsapp") ?? ""),
      instagram: String(data.get("instagram") ?? ""),
      facebook: String(data.get("facebook") ?? ""),
      youtube: String(data.get("youtube") ?? ""),
      tiktok: String(data.get("tiktok") ?? ""),
    });
    setPending(false);
    if (!result.ok) {
      const sentence = labels.errors[result.code as keyof typeof labels.errors] ?? "";
      setError(revealFailureCode(sentence === labels.errors.unknown ? "" : sentence, result.code));
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      data-tour={ADMIN_TOUR_ANCHORS.siteDataForm}
    >
      <Field id="site-data-name" name="name" label={labels.name} defaultValue={values.name} maxLength={80} />
      <Field id="site-data-email" name="email" label={labels.email} defaultValue={values.email} type="email" maxLength={200} />
      <Field id="site-data-phone" name="phone" label={labels.phone} defaultValue={values.phone} type="tel" maxLength={40} />
      <Field id="site-data-address" name="address" label={labels.address} defaultValue={values.address} maxLength={180} />
      <Field id="site-data-whatsapp" name="whatsapp" label={labels.whatsapp} defaultValue={values.whatsapp} maxLength={200} />
      <Field id="site-data-instagram" name="instagram" label={labels.instagram} defaultValue={values.instagram} maxLength={200} />
      <Field id="site-data-facebook" name="facebook" label={labels.facebook} defaultValue={values.facebook} maxLength={200} />
      <Field id="site-data-youtube" name="youtube" label={labels.youtube} defaultValue={values.youtube} maxLength={200} />
      <Field id="site-data-tiktok" name="tiktok" label={labels.tiktok} defaultValue={values.tiktok} maxLength={200} />
      {saved ? <p className="text-sm text-[var(--color-foreground)]">{labels.saved}</p> : null}
      {error ? <p className="text-sm text-[var(--color-error)]">{error}</p> : null}
      <span data-tour={ADMIN_TOUR_ANCHORS.siteDataSave}>
        <Button type="submit" isLoading={pending}>
          <Save className="h-4 w-4" aria-hidden />
          {labels.save}
        </Button>
      </span>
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
      <input
        id={id}
        name={name}
        type={type}
        maxLength={maxLength}
        defaultValue={defaultValue}
        className={fieldClass}
      />
    </label>
  );
}
