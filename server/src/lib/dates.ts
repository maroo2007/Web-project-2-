// Analytics days are Cairo calendar days (the UI shows Africa/Cairo time).
export const TZ = 'Africa/Cairo';

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** YYYY-MM-DD of the given instant in Cairo. */
export function cairoDate(d: Date = new Date()): string {
  return fmt.format(d);
}

const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Minutes Cairo is ahead of UTC at the given instant (120 or 180). */
function cairoOffsetMinutes(d: Date): number {
  const p = Object.fromEntries(partsFmt.formatToParts(d).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60000);
}

/** The UTC instant at which the given Cairo calendar day starts. */
export function cairoDayStart(isoDate: string): Date {
  const guess = new Date(`${isoDate}T00:00:00Z`);
  const offset = cairoOffsetMinutes(guess);
  const candidate = new Date(guess.getTime() - offset * 60000);
  // Correct across a DST change on that day.
  const offset2 = cairoOffsetMinutes(candidate);
  return offset2 === offset ? candidate : new Date(guess.getTime() - offset2 * 60000);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A date-only value stored as UTC midnight (reports.range_from / range_to). */
export function dateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}
