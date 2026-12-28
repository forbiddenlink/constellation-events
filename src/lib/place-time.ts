/**
 * Format an instant in a place's own time zone. The zone's short name is added
 * only when the viewer's clock would read differently, so a visitor looking at
 * somewhere far away can tell whose time it is.
 */
export function formatPlaceTime(
  date: Date,
  timeZone: string | undefined,
  options: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" }
): string {
  const viewer = date.toLocaleString(undefined, options);
  if (!timeZone) return viewer;
  const place = date.toLocaleString(undefined, { ...options, timeZone });
  return place === viewer
    ? place
    : date.toLocaleString(undefined, { ...options, timeZone, timeZoneName: "short" });
}
