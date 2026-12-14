import { describe, expect, it } from "vitest";
import { validateBookSearch } from "./bookSearch";

const id = "3f2b6c1e-8a4d-4c2b-9f1e-2a7d5b9c0e11";

describe("validateBookSearch", () => {
  it("keeps a well-formed choice from the mobile app", () => {
    expect(validateBookSearch({ service: id, date: "2026-12-15", time: "10:00" })).toEqual({ service: id, date: "2026-12-15", time: "10:00" });
  });
  it("returns nothing when no choice is passed", () => {
    expect(validateBookSearch({})).toEqual({});
  });
  it("drops badly formed values one by one", () => {
    expect(validateBookSearch({ service: "x' or 1=1", date: "15/12/2026", time: "25:00" })).toEqual({});
    expect(validateBookSearch({ service: id, date: "2026-12-15", time: "9:00" })).toEqual({ service: id, date: "2026-12-15" });
  });
  it("ignores non-string values", () => {
    expect(validateBookSearch({ service: 123, date: ["2026-12-15"], time: { h: 10 } })).toEqual({});
  });
});
