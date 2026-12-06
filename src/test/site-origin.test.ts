import { describe, it, expect } from "vitest";
import { resolveSiteOrigin, DEV_FALLBACK_ORIGIN } from "@/lib/site-origin";

describe("resolveSiteOrigin", () => {
  it("uses SITE_URL in production and ignores the request host", () => {
    expect(resolveSiteOrigin({ siteUrl: "https://book.example.com/some/path", production: true, requestUrl: "https://evil.example/x" }))
      .toBe("https://book.example.com");
  });
  it("throws a clear error in production when SITE_URL is missing", () => {
    expect(() => resolveSiteOrigin({ siteUrl: undefined, production: true, requestUrl: "https://evil.example/x" })).toThrow(/SITE_URL is not set/);
  });
  it("rejects a non-https or invalid SITE_URL in production", () => {
    expect(() => resolveSiteOrigin({ siteUrl: "http://book.example.com", production: true })).toThrow(/https/);
    expect(() => resolveSiteOrigin({ siteUrl: "not a url", production: true })).toThrow(/not a valid URL/);
  });
  it("outside production falls back to localhost only", () => {
    expect(resolveSiteOrigin({ siteUrl: undefined, production: false, requestUrl: "http://localhost:3000/_serverFn/x" })).toBe("http://localhost:3000");
    expect(resolveSiteOrigin({ siteUrl: undefined, production: false, requestUrl: "https://evil.example/x" })).toBe(DEV_FALLBACK_ORIGIN);
    expect(resolveSiteOrigin({ siteUrl: undefined, production: false })).toBe(DEV_FALLBACK_ORIGIN);
    expect(resolveSiteOrigin({ siteUrl: "http://localhost:5173", production: false })).toBe("http://localhost:5173");
  });
});
