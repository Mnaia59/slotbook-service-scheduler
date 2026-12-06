import type { Booking, DayHours, DayKey } from "./sample-data";

const KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export const dayKeyOf = (d: Date): DayKey => KEYS[d.getDay()] ?? "mon";
const toMin = (t: string) => { const [h, m] = t.split(":"); return Number(h ?? 0) * 60 + Number(m ?? 0); };
const toTime = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** Free start times for a service on a date: within opening hours, the whole service must fit, no overlap with bookings. */
export function freeSlots(opts: {
  date: string; dayKey: DayKey; hours: Record<DayKey, DayHours>; daysOff: string[];
  durationMin: number; bookings: (Booking & { durationMin: number })[]; stepMin?: number;
}): string[] {
  const h = opts.hours[opts.dayKey];
  if (!h || !h.open || opts.daysOff.includes(opts.date)) return [];
  const step = opts.stepMin ?? 30;
  const taken = opts.bookings.filter((b) => b.date === opts.date)
    .map((b) => [toMin(b.time), toMin(b.time) + b.durationMin] as const);
  const out: string[] = [];
  for (let s = toMin(h.start); s + opts.durationMin <= toMin(h.end); s += step) {
    const e = s + opts.durationMin;
    if (!taken.some(([bs, be]) => s < be && e > bs)) out.push(toTime(s));
  }
  return out;
}
