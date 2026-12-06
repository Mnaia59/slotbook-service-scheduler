// Pure slot logic. All wall-clock values ("YYYY-MM-DD", "HH:MM") are in the BUSINESS time zone;
// instants (Date) are absolute. No I/O here so it stays easy to test.

/** Opening hours for one weekday. day: 0 = Sunday ... 6 = Saturday (same as Date#getUTCDay). */
export type DayHours = { day: number; isOpen: boolean; start: string; end: string };
export type BusyRange = { start: Date; end: Date };
export type Slot = { time: string; start: Date; end: Date };

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export const toMin = (t: string) => {
  const [h, m] = t.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
};
export const toTime = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(timeZone: string) {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Wall-clock parts of an instant in a time zone. */
export function zonedParts(instant: Date, timeZone: string) {
  const p: Record<string, number> = {};
  for (const { type, value } of partsFormatter(timeZone).formatToParts(instant)) {
    if (type !== "literal") p[type] = Number(value);
  }
  const get = (k: string) => p[k] ?? 0;
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute"), second: get("second") };
}

/** Offset (ms) of the zone from UTC at an instant: positive east of Greenwich. */
function offsetAt(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** "YYYY-MM-DD" of an instant as seen in the zone. */
export function dateInZone(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** "HH:MM" of an instant as seen in the zone. */
export function timeInZone(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone);
  return toTime(p.hour * 60 + p.minute);
}

/**
 * The instant at which the zone's wall clock shows `date` `time`.
 * Returns null for wall times that don't exist (skipped by a DST change).
 * For repeated wall times (clocks going back) the earlier instant is returned.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date | null {
  const [y, mo, d] = date.split("-").map(Number);
  const wall = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1) + toMin(time) * MIN;
  const candidates = new Set<number>();
  for (const probe of [wall - DAY / 2, wall, wall + DAY / 2]) {
    candidates.add(wall - offsetAt(new Date(probe), timeZone));
  }
  const valid = [...candidates]
    .filter((t) => { const p = zonedParts(new Date(t), timeZone); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) === wall; })
    .sort((a, b) => a - b);
  return valid.length ? new Date(valid[0] as number) : null;
}

/** Day of week (0 = Sunday) of a calendar date. */
export const weekdayOf = (date: string) => new Date(date + "T00:00:00Z").getUTCDay();

/** Calendar date `n` days after `date`. */
export function addDays(date: string, n: number) {
  return new Date(Date.parse(date + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
}

/** Whether the business takes bookings on this date at all. */
export function isOpenOn(date: string, hours: DayHours[], daysOff: string[]) {
  const h = hours.find((x) => x.day === weekdayOf(date));
  return !!h && h.isOpen && !daysOff.includes(date);
}

export type SlotCheck =
  | { ok: true; date: string; time: string; end: Date }
  | { ok: false; reason: "past" | "closed" | "day_off" | "outside_hours" };

/**
 * Server-side re-check of one requested start instant, using the same rules as freeSlots
 * (busy times are enforced separately by the database's no-overlap constraint).
 */
export function checkSlot(opts: {
  start: Date; timeZone: string; hours: DayHours[]; daysOff: string[]; durationMin: number; now: Date; stepMin?: number;
}): SlotCheck {
  if (Number.isNaN(opts.start.getTime()) || opts.start <= opts.now) return { ok: false, reason: "past" };
  const date = dateInZone(opts.start, opts.timeZone);
  if (opts.daysOff.includes(date)) return { ok: false, reason: "day_off" };
  const h = opts.hours.find((x) => x.day === weekdayOf(date));
  if (!h || !h.isOpen) return { ok: false, reason: "closed" };
  const match = freeSlots({ ...opts, date, busy: [] }).find((s) => s.start.getTime() === opts.start.getTime());
  return match ? { ok: true, date, time: match.time, end: match.end } : { ok: false, reason: "outside_hours" };
}

/**
 * Free start times for a service on a date in the business time zone:
 * within opening hours, the whole service fits before closing, no overlap with busy ranges,
 * and the start is after `now` (past times are hidden).
 */
export function freeSlots(opts: {
  date: string; timeZone: string; hours: DayHours[]; daysOff: string[];
  durationMin: number; busy: BusyRange[]; now: Date; stepMin?: number;
}): Slot[] {
  if (!isOpenOn(opts.date, opts.hours, opts.daysOff)) return [];
  const h = opts.hours.find((x) => x.day === weekdayOf(opts.date));
  if (!h) return [];
  const close = zonedTimeToUtc(opts.date, h.end, opts.timeZone);
  if (!close) return [];
  const step = opts.stepMin ?? 30;
  const out: Slot[] = [];
  for (let m = toMin(h.start); m + opts.durationMin <= toMin(h.end); m += step) {
    const start = zonedTimeToUtc(opts.date, toTime(m), opts.timeZone);
    if (!start) continue; // skipped by a DST change
    const end = new Date(start.getTime() + opts.durationMin * MIN);
    if (end > close || start <= opts.now) continue;
    if (opts.busy.some((b) => start < b.end && end > b.start)) continue;
    out.push({ time: toTime(m), start, end });
  }
  return out;
}
