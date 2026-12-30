/** Replaces the preferred section and keeps every other requested section. */
export function replacedBundleSectionIds(
  preferred: string | null,
  additional: string[] | null | undefined,
  sectionId: string,
): string[] {
  const next = sectionId.trim();
  const current = [preferred, ...(additional ?? [])]
    .map((id) => (id ?? "").trim())
    .filter(Boolean);
  const unique = [...new Set(current)];
  if (!next) return unique;
  if (unique.includes(next)) return [next, ...unique.filter((id) => id !== next)];
  const rest = unique.filter((id) => id !== (preferred ?? "").trim() && id !== next);
  return [next, ...rest];
}
