import type { BundleYearMonth } from "@/types/bundlePricing";

/** Formats a calendar date with no time zone shift. */
export function formatBundleDate(isoDate: string, locale: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

export function formatBundleMonth(month: BundleYearMonth, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(month.year, month.month - 1, 1)),
  );
}

/** 0 is Sunday. 2023-01-01 was a Sunday. */
export function formatBundleWeekday(dayOfWeek: number, locale: string): string {
  const name = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2023, 0, 1 + dayOfWeek)),
  );
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}
