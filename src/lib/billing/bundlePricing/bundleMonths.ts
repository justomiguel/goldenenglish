import type { BundleSection, BundleYearMonth } from "@/types/bundlePricing";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

function ordinal(m: BundleYearMonth): number {
  return m.year * 12 + (m.month - 1);
}

function fromOrdinal(n: number): BundleYearMonth {
  return { year: Math.floor(n / 12), month: (n % 12) + 1 };
}

export function bundleMonthOf(isoDate: string): BundleYearMonth | null {
  const match = ISO_DATE.exec(isoDate);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

export function compareBundleMonths(a: BundleYearMonth, b: BundleYearMonth): number {
  return ordinal(a) - ordinal(b);
}

export function bundleMonthKey(m: BundleYearMonth): string {
  return `${m.year}-${String(m.month).padStart(2, "0")}`;
}

export function listBundleMonths(startsOn: string, endsOn: string): BundleYearMonth[] {
  const start = bundleMonthOf(startsOn);
  const end = bundleMonthOf(endsOn);
  if (!start || !end) return [];
  const out: BundleYearMonth[] = [];
  for (let n = ordinal(start); n <= ordinal(end); n += 1) out.push(fromOrdinal(n));
  return out;
}

export function bundleSectionActiveIn(section: BundleSection, month: BundleYearMonth): boolean {
  const start = bundleMonthOf(section.startsOn);
  const end = bundleMonthOf(section.endsOn);
  if (!start || !end) return false;
  return ordinal(start) <= ordinal(month) && ordinal(month) <= ordinal(end);
}

export function addBundleDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function bundleWeekday(isoDate: string): number {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).getUTCDay();
}

function hasClassLeft(section: BundleSection, today: string): boolean {
  if (section.slots.length === 0) return today <= section.endsOn;
  const monthKey = today.slice(0, 7);
  for (let day = today; day.startsWith(monthKey) && day <= section.endsOn; ) {
    const weekday = bundleWeekday(day);
    if (day >= section.startsOn && section.slots.some((s) => s.dayOfWeek === weekday)) return true;
    day = addBundleDays(day, 1);
  }
  return false;
}

/** First month with a class left. The distance to the start has no limit. */
export function pickBundleMonth(sections: BundleSection[], today: string): BundleYearMonth | null {
  const current = bundleMonthOf(today);
  if (!current) return null;
  let best: BundleYearMonth | null = null;
  for (const section of sections) {
    for (const month of listBundleMonths(section.startsOn, section.endsOn)) {
      const diff = compareBundleMonths(month, current);
      if (diff < 0 || (diff === 0 && !hasClassLeft(section, today))) continue;
      if (!best || compareBundleMonths(month, best) < 0) best = month;
      break;
    }
  }
  return best;
}

export function resolveBundleToday(now: Date, timeZone: string): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  try {
    return format(timeZone);
  } catch {
    return format("UTC");
  }
}
