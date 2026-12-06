import { describe, it, expect } from "vitest";
import { freeSlots } from "@/lib/slots";
import { weeklyHours } from "@/lib/sample-data";

const base = { date: "2027-01-04", dayKey: "mon" as const, hours: weeklyHours, daysOff: [], bookings: [] };

describe("freeSlots", () => {
  it("service must fit before closing", () => {
    const s = freeSlots({ ...base, durationMin: 60 });
    expect(s[0]).toBe("09:00");
    expect(s.at(-1)).toBe("16:00");
  });
  it("no slots on a day off or closed day", () => {
    expect(freeSlots({ ...base, daysOff: ["2027-01-04"], durationMin: 60 })).toEqual([]);
    expect(freeSlots({ ...base, dayKey: "sun", durationMin: 60 })).toEqual([]);
  });
  it("excludes slots overlapping a booking", () => {
    const b = [{ id: "x", serviceId: "s1", customer: "", email: "", phone: "", date: "2027-01-04", time: "10:00", depositPaid: 0, durationMin: 60 }];
    const s = freeSlots({ ...base, durationMin: 60, bookings: b });
    expect(s).not.toContain("09:30");
    expect(s).not.toContain("10:30");
    expect(s).toContain("09:00");
    expect(s).toContain("11:00");
  });
});
