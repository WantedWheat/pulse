import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fdu } from "../../src/config/schools/fdu";
import { isHomeVenue, parseFeed } from "../../src/lib/ics/parse";

// Home/away is decided by venue, never by the word "vs" (CLAUDE.md, PRD section 6).
describe("isHomeVenue", () => {
  it.each([
    ["Hackensack, N.J., Bogota Savings Bank Center", true],
    ["Teaneck, N.J., Macron Stadium", true],
    ["Hackensack, N.J., Bowler City", true],
    ["  hackensack,  n.j. ,  BOGOTA  savings bank center ", true], // spacing and case don't matter
    ["Mount Joy, Pa., Clearview Lanes", false],
    ["Hackettstown, N.J.", false], // a city with no venue is not a home game
    ["At Higher Seed", false],
    ["TBD", false],
    ["", false],
  ])("%j → %s", (location, expected) => {
    expect(isHomeVenue(location, fdu)).toBe(expected);
  });

  it("returns false when there is no location", () => {
    expect(isHomeVenue(null, fdu)).toBe(false);
    expect(isHomeVenue(undefined, fdu)).toBe(false);
  });
});

describe("home/away on the FDU fixture", () => {
  const events = parseFeed(readFileSync("tests/fixtures/fdu-calendar.ics", "utf8"), fdu, "America/New_York");

  it("marks a 'vs' game at an away venue as away", () => {
    // "[L] ... Women's Bowling vs LIU" at Clearview Lanes, Mount Joy, Pa.
    const e = events.find((x) => x.sourceUid === "vcal_13514-fduknights.com");
    expect(e?.title).toBe("Women's Bowling vs LIU");
    expect(e?.isHome).toBe(false);
  });

  it("counts many 'vs' events as away, so the word 'vs' can't be trusted", () => {
    const vsAway = events.filter((e) => e.title.includes(" vs ") && !e.isHome);
    expect(vsAway.length).toBeGreaterThan(50);
  });

  it("finds home games only at the configured venues", () => {
    const homeVenues = new Set(events.filter((e) => e.isHome).map((e) => e.venue));
    expect([...homeVenues].sort()).toEqual([
      "Hackensack, N.J., Bogota Savings Bank Center",
      "Hackensack, N.J., Bowler City",
      "Teaneck, N.J., Macron Stadium",
    ]);
    expect(events.filter((e) => e.isHome)).toHaveLength(58);
  });

  it("never marks an 'at' event as home", () => {
    expect(events.filter((e) => e.title.includes(" at ") && e.isHome)).toEqual([]);
  });
});
