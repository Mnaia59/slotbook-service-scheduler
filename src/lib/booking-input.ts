// Pure input validation shared by the server functions (and their tests). Never trust the browser.
import { SLUG_RE } from "./format";

export type CheckoutRequest = { slug: string; serviceId: string; startsAt: string; name: string; email: string; phone: string };
export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\-.\s]+$/;
export const STRIPE_SESSION_RE = /^cs_(test|live)_[A-Za-z0-9]{10,250}$/;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (raw: unknown): Record<string, unknown> => (raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {});

export const isSlug = (s: string) => s.length >= 3 && s.length <= 60 && SLUG_RE.test(s);

export function parseCheckoutInput(raw: unknown): Result<{ value: CheckoutRequest & { start: Date } }> {
  const r = obj(raw);
  const slug = str(r["slug"]);
  const serviceId = str(r["serviceId"]);
  const startsAt = str(r["startsAt"]);
  const name = str(r["name"]).trim();
  const email = str(r["email"]).trim();
  const phone = str(r["phone"]).trim();
  if (!isSlug(slug)) return { ok: false, error: "This booking page doesn't exist." };
  if (!UUID_RE.test(serviceId)) return { ok: false, error: "Please choose a service." };
  const start = new Date(startsAt);
  if (startsAt.length > 40 || !ISO_RE.test(startsAt) || Number.isNaN(start.getTime())) return { ok: false, error: "Please choose a time." };
  if (name.length < 1 || name.length > 100) return { ok: false, error: "Please enter your full name (up to 100 characters)." };
  if (email.length > 254 || !EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid email address." };
  if (phone.length < 3 || phone.length > 32 || !PHONE_RE.test(phone)) return { ok: false, error: "Please enter a valid phone number." };
  return { ok: true, value: { slug, serviceId, startsAt, name, email, phone, start } };
}

export const slotRejection = {
  past: "That time has already passed. Please pick another one.",
  closed: "The business is closed on that day. Please pick another date.",
  day_off: "The business is closed on that day. Please pick another date.",
  outside_hours: "That time isn't available. Please pick another one.",
} as const;
