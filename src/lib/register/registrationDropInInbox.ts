/** PostgREST keeps null intent. `neq` alone would drop those legacy rows. */
export const DROP_IN_KEEP_OR = "intent.is.null,intent.neq.drop_in";

export function keepRegistrationInboxIntent(intent: string | null | undefined): boolean {
  return intent !== "drop_in";
}

export function applyDropInInboxExclusion<T extends { or: (filters: string) => unknown }>(
  query: T,
  planActive: boolean,
): T {
  return planActive ? (query.or(DROP_IN_KEEP_OR) as T) : query;
}
