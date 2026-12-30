import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import type { DropInBooking, DropInStatus } from "@/types/bundlePricing";

const STATUSES = new Set<DropInStatus>([
  "pending_payment",
  "paid",
  "attended",
  "absent",
  "cancelled",
]);

export function asDropInStatus(value: unknown): DropInStatus | null {
  return typeof value === "string" && STATUSES.has(value as DropInStatus)
    ? (value as DropInStatus)
    : null;
}

export function mapDropInBooking(
  row: Record<string, unknown>,
  person: { first_name?: unknown; last_name?: unknown } | undefined,
  sectionName: string,
): DropInBooking | null {
  const status = asDropInStatus(row.status);
  if (!status || typeof row.id !== "string") return null;
  return {
    id: row.id,
    registrationId: String(row.registration_id ?? ""),
    sectionId: String(row.section_id ?? ""),
    sectionName,
    classDate: String(row.class_date ?? "").slice(0, 10),
    amount: Number(row.amount) || 0,
    currency: String(row.currency ?? ""),
    status,
    personName: formatProfileNameSurnameFirst(
      person?.first_name == null ? null : String(person.first_name),
      person?.last_name == null ? null : String(person.last_name),
    ),
  };
}
