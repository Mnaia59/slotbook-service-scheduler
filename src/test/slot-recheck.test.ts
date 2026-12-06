import { describe, it, expect } from "vitest";
import { checkSlot, type DayHours } from "@/lib/slots";
import { parseCheckoutInput } from "@/lib/booking-input";

const hours: DayHours[] = [
  { day: 0, isOpen: false, start: "09:00", end: "17:00" },
  ...[1, 2, 3, 4, 5].map((day) => ({ day, isOpen: true, start: "09:00", end: "17:00" })),
  { day: 6, isOpen: true, start: "10:00", end: "13:00" },
];
// Business in London; "now" is Friday 1 Jan 2027 08:00 UTC.
const base = { timeZone: "Europe/London", hours, daysOff: ["2027-01-05"], durationMin: 60, now: new Date("2027-01-01T08:00:00Z") };
const at = (iso: string) => checkSlot({ ...base, start: new Date(iso) });

describe("server slot re-check", () => {
  it("accepts a valid slot and returns its end from the service duration", () => {
    const r = at("2027-01-04T10:00:00Z");
    expect(r).toMatchObject({ ok: true, date: "2027-01-04", time: "10:00" });
    if (r.ok) expect(r.end.toISOString()).toBe("2027-01-04T11:00:00.000Z");
  });
  it("rejects a time in the past", () => {
    expect(at("2027-01-01T07:00:00Z")).toEqual({ ok: false, reason: "past" });
    expect(at("2027-01-01T08:00:00Z")).toEqual({ ok: false, reason: "past" });
  });
  it("rejects a closed day", () => {
    expect(at("2027-01-03T10:00:00Z")).toEqual({ ok: false, reason: "closed" }); // Sunday
  });
  it("rejects a day off", () => {
    expect(at("2027-01-05T10:00:00Z")).toEqual({ ok: false, reason: "day_off" });
  });
  it("rejects slots outside opening hours or that don't fit before closing", () => {
    expect(at("2027-01-04T08:00:00Z")).toEqual({ ok: false, reason: "outside_hours" }); // before opening
    expect(at("2027-01-04T16:30:00Z")).toEqual({ ok: false, reason: "outside_hours" }); // 60 min doesn't fit before 17:00
    expect(at("2027-01-04T17:00:00Z")).toEqual({ ok: false, reason: "outside_hours" }); // at closing
    expect(at("2027-01-04T10:10:00Z")).toEqual({ ok: false, reason: "outside_hours" }); // not on the slot grid
  });
  it("uses the business time zone, not UTC", () => {
    // Summer: 09:00 London is 08:00 UTC, so 08:00Z is the first slot and 07:00Z is before opening.
    expect(at("2027-07-05T08:00:00Z")).toMatchObject({ ok: true, time: "09:00" });
    expect(at("2027-07-05T07:00:00Z")).toEqual({ ok: false, reason: "outside_hours" });
  });
});

describe("checkout input validation", () => {
  const good = { slug: "bright-minds", serviceId: "11111111-2222-4333-8444-555555555555", startsAt: "2027-01-04T10:00:00.000Z", name: "Emma", email: "emma@example.com", phone: "+44 7700 900001" };
  it("accepts good input", () => expect(parseCheckoutInput(good).ok).toBe(true));
  it("rejects bad values", () => {
    for (const patch of [
      { slug: "Bad Slug" }, { serviceId: "nope" }, { startsAt: "tomorrow" }, { startsAt: "2027-13-40T10:00:00Z" },
      { name: "" }, { name: "x".repeat(101) }, { email: "not-an-email" }, { phone: "call me" }, { phone: "1".repeat(33) },
    ]) expect(parseCheckoutInput({ ...good, ...patch }).ok, JSON.stringify(patch)).toBe(false);
    expect(parseCheckoutInput(null).ok).toBe(false);
  });
});
