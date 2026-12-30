/** First date of the attendance drop-in list. Later dates stay visible, so staff see upcoming bookings. */
export function attendanceDropInFrom(classDays: string[] | undefined, todayIso: string): string {
  let from = todayIso;
  for (const day of classDays ?? []) if (day < from) from = day;
  return from;
}
