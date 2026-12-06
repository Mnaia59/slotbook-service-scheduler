// Pure: decides the origin used in Stripe success/cancel URLs.

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
export const DEV_FALLBACK_ORIGIN = "http://localhost:8080";

/**
 * - SITE_URL set → its origin (must be http(s); https in production).
 * - Production without SITE_URL → throws: the request's Host/Origin header is never trusted.
 * - Not production → the request origin only if it is localhost, otherwise http://localhost:8080.
 */
export function resolveSiteOrigin(opts: { siteUrl: string | undefined; production: boolean; requestUrl?: string | undefined }): string {
  if (opts.siteUrl) {
    let url: URL;
    try { url = new URL(opts.siteUrl); } catch { throw new Error("Server misconfigured: SITE_URL is not a valid URL. See docs/LAUNCH_SETUP.md."); }
    if (url.protocol !== "https:" && !(url.protocol === "http:" && !opts.production)) {
      throw new Error("Server misconfigured: SITE_URL must start with https:// in production. See docs/LAUNCH_SETUP.md.");
    }
    return url.origin;
  }
  if (opts.production) {
    throw new Error("Server misconfigured: SITE_URL is not set. It is required in production. See docs/LAUNCH_SETUP.md.");
  }
  if (opts.requestUrl) {
    try {
      const url = new URL(opts.requestUrl);
      if (LOCAL_HOSTS.has(url.hostname)) return url.origin;
    } catch { /* fall through */ }
  }
  return DEV_FALLBACK_ORIGIN;
}
