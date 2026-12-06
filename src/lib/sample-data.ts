export type Service = { id: string; name: string; durationMin: number; price: number; deposit: number };
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type DayHours = { open: boolean; start: string; end: string };
export type Booking = {
  id: string; serviceId: string; customer: string; email: string; phone: string;
  date: string; time: string; depositPaid: number;
};

export const business = { name: "Bright Minds Tutoring", slug: "bright-minds", timeZone: "Europe/London" };

export const services: Service[] = [
  { id: "s1", name: "Math tutoring", durationMin: 60, price: 45, deposit: 10 },
  { id: "s2", name: "Exam prep intensive", durationMin: 90, price: 70, deposit: 20 },
  { id: "s3", name: "Quick homework help", durationMin: 30, price: 25, deposit: 5 },
];

export const DAYS: { key: DayKey; label: string }[] = [
  { key: "mon", label: "Monday" }, { key: "tue", label: "Tuesday" }, { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" }, { key: "fri", label: "Friday" }, { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

export const weeklyHours: Record<DayKey, DayHours> = {
  mon: { open: true, start: "09:00", end: "17:00" },
  tue: { open: true, start: "09:00", end: "17:00" },
  wed: { open: true, start: "12:00", end: "20:00" },
  thu: { open: true, start: "09:00", end: "17:00" },
  fri: { open: true, start: "09:00", end: "15:00" },
  sat: { open: true, start: "10:00", end: "13:00" },
  sun: { open: false, start: "09:00", end: "17:00" },
};

export const daysOff: string[] = ["2026-12-25", "2026-12-26", "2027-01-01"];

export function toISODate(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Sample bookings relative to a given "today" so the demo always has data. */
export function sampleBookings(today: Date): Booking[] {
  const day = (offset: number) => { const d = new Date(today); d.setDate(d.getDate() + offset); return toISODate(d); };
  return [
    { id: "b1", serviceId: "s1", customer: "Emma Wilson", email: "emma@example.com", phone: "+44 7700 900001", date: day(0), time: "10:00", depositPaid: 10 },
    { id: "b2", serviceId: "s3", customer: "Liam Patel", email: "liam@example.com", phone: "+44 7700 900002", date: day(0), time: "14:30", depositPaid: 5 },
    { id: "b3", serviceId: "s2", customer: "Sofia Garcia", email: "sofia@example.com", phone: "+44 7700 900003", date: day(1), time: "09:00", depositPaid: 20 },
    { id: "b4", serviceId: "s1", customer: "Noah Brown", email: "noah@example.com", phone: "+44 7700 900004", date: day(2), time: "13:00", depositPaid: 10 },
    { id: "b5", serviceId: "s1", customer: "Ava Chen", email: "ava@example.com", phone: "+44 7700 900005", date: day(4), time: "11:00", depositPaid: 10 },
  ];
}

export const money = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
