// Optional pre-selection, e.g. from the SlotBook mobile app: ?service=<uuid>&date=YYYY-MM-DD&time=HH:MM.
// Only the format is trusted here; the page still checks the service, the day and the free time itself.
export type BookSearch = { service?: string; date?: string; time?: string };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validateBookSearch(search: Record<string, unknown>): BookSearch {
  const out: BookSearch = {};
  const service = search["service"], date = search["date"], time = search["time"];
  if (typeof service === "string" && UUID_RE.test(service)) out.service = service;
  if (typeof date === "string" && DATE_RE.test(date)) out.date = date;
  if (typeof time === "string" && TIME_RE.test(time)) out.time = time;
  return out;
}
