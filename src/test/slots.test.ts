import { describe, it, expect } from "vitest";
import { freeSlots, zonedTimeToUtc, dateInZone, weekdayOf, addDays, isOpenOn, type DayHours } from "@/lib/slots";

const hours: DayHours[] = [
  { day: 0, isOpen: false, start: "09:00", end: "17:00" },
  ...[1, 2, 3, 4, 5].map((day) => ({ day, isOpen: true, start: "09:00", end: "17:00" })),
  { day: 6, isOpen: true, start: "10:00", end: "13:00" },
];
const LONDON = "Europe/London";
// Monday 4 Jan 2027 (winter: London = UTC+0)
const base = { date: "2027-01-04", timeZone: LONDON, hours, daysOff: [] as string[], busy: [], now: new Date("2027-01-01T00:00:00Z") };
const times = (s: { time: string }[]) => s.map((x) => x.time);

describe("time zone helpers", () => {
  it("converts wall time to UTC in winter and summer", () => {
    expect(zonedTimeToUtc("2027-01-04", "09:00", LONDON)?.toISOString()).toBe("2027-01-04T09:00:00.000Z");
    expect(zonedTimeToUtc("2027-07-05", "09:00", LONDON)?.toISOString()).toBe("2027-07-05T08:00:00.000Z");
    expect(zonedTimeToUtc("2027-01-04", "09:00", "America/New_York")?.toISOString()).toBe("2027-01-04T14:00:00.000Z");
    expect(zonedTimeToUtc("2027-01-04", "09:00", "Asia/Tokyo")?.toISOString()).toBe("2027-01-04T00:00:00.000Z");
  });
  it("returns null for a wall time skipped by DST and the earlier instant for a repeated one", () => {
    expect(zonedTimeToUtc("2027-03-28", "01:30", LONDON)).toBeNull();
    expect(zonedTimeToUtc("2027-10-31", "01:30", LONDON)?.toISOString()).toBe("2027-10-31T00:30:00.000Z");
  });
  it("reads dates in the business zone, not the browser zone", () => {
    const instant = new Date("2027-01-04T23:30:00Z");
    expect(dateInZone(instant, LONDON)).toBe("2027-01-04");
    expect(dateInZone(instant, "Asia/Tokyo")).toBe("2027-01-05");
  });
  it("calendar helpers", () => {
    expect(weekdayOf("2027-01-04")).toBe(1);
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(isOpenOn("2027-01-03", hours, [])).toBe(false);
    expect(isOpenOn("2027-01-04", hours, ["2027-01-04"])).toBe(false);
  });
});

describe("freeSlots", () => {
  it("service must fit before closing", () => {
    const s = freeSlots({ ...base, durationMin: 60 });
    expect(s[0]?.time).toBe("09:00");
    expect(s.at(-1)?.time).toBe("16:00");
    expect(s[0]?.start.toISOString()).toBe("2027-01-04T09:00:00.000Z");
  });
  it("no slots on a day off or closed day", () => {
    expect(freeSlots({ ...base, daysOff: ["2027-01-04"], durationMin: 60 })).toEqual([]);
    expect(freeSlots({ ...base, date: "2027-01-03", durationMin: 60 })).toEqual([]);
  });
  it("excludes slots overlapping a busy range", () => {
    const busy = [{ start: new Date("2027-01-04T10:00:00Z"), end: new Date("2027-01-04T11:00:00Z") }];
    const s = times(freeSlots({ ...base, durationMin: 60, busy }));
    expect(s).not.toContain("09:30");
    expect(s).not.toContain("10:30");
    expect(s).toContain("09:00");
    expect(s).toContain("11:00");
  });
  it("uses the business time zone for opening hours and busy ranges", () => {
    // Summer: 09:00 London = 08:00 UTC
    const busy = [{ start: new Date("2027-07-05T08:00:00Z"), end: new Date("2027-07-05T09:00:00Z") }];
    const s = freeSlots({ ...base, date: "2027-07-05", durationMin: 60, busy });
    expect(times(s)).not.toContain("09:00");
    expect(s[0]?.time).toBe("10:00");
    expect(s[0]?.start.toISOString()).toBe("2027-07-05T09:00:00.000Z");
    // Tokyo business: 09:00 Tokyo = 00:00 UTC
    const tokyo = freeSlots({ ...base, timeZone: "Asia/Tokyo", durationMin: 60 });
    expect(tokyo[0]?.start.toISOString()).toBe("2027-01-04T00:00:00.000Z");
  });
  it("hides times in the past", () => {
    const s = times(freeSlots({ ...base, durationMin: 60, now: new Date("2027-01-04T12:10:00Z") }));
    expect(s[0]).toBe("12:30");
    expect(s).not.toContain("12:00");
  });
});
