import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fdu } from "../../src/config/schools/fdu";
import { parseFeed, splitSummary, toSportKey, zonedMidnightToUtc } from "../../src/lib/ics/parse";

const feed = readFileSync("tests/fixtures/fdu-calendar.ics", "utf8");
const events = parseFeed(feed, fdu, "America/New_York");
const byUid = (uid: string) => {
  const event = events.find((e) => e.sourceUid === uid);
  if (!event) throw new Error(`fixture has no event ${uid}`);
  return event;
};

describe("parseFeed on the FDU fixture", () => {
  it("reads every event, sorted by start time", () => {
    expect(events).toHaveLength(177);
    const starts = events.map((e) => e.startsAt);
    expect(starts).toEqual([...starts].sort());
  });

  it("never leaves a result prefix or the school name in a title", () => {
    for (const e of events) {
      expect(e.title).not.toMatch(/^\[/);
      expect(e.title).not.toContain("Fairleigh Dickinson University");
      expect(e.sportKey).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("parses a timed home game", () => {
    expect(byUid("vcal_13489-fduknights.com")).toEqual({
      sourceUid: "vcal_13489-fduknights.com",
      sport: "Men's Basketball",
      sportKey: "mens-basketball",
      title: "Men's Basketball vs Manhattanville",
      opponent: "Manhattanville",
      startsAt: "2026-12-28T17:00:00.000Z",
      endsAt: "2026-12-28T19:00:00.000Z",
      allDay: false,
      venue: "Hackensack, N.J., Bogota Savings Bank Center",
      isHome: true,
      url: expect.stringMatching(/^https:\/\/fduknights\.com\/calendar\.aspx\?game_id=13489&sport_id=\d+$/),
    });
  });

  it("strips the result prefix, ranking and round suffix from an opponent", () => {
    const e = byUid("vcal_13494-fduknights.com"); // "[T] ... Women's Soccer at #1 Central Connecticut  - Championship"
    expect(e.sport).toBe("Women's Soccer");
    expect(e.opponent).toBe("Central Connecticut");
    expect(e.title).toBe("Women's Soccer at Central Connecticut");
  });

  it("handles flag football titles that have no 'vs'", () => {
    const e = byUid("vcal_13769-fduknights.com"); // "Women's Flag Football  Caldwell"
    expect(e.sport).toBe("Women's Flag Football");
    expect(e.opponent).toBe("Caldwell");
    expect(e.title).toBe("Women's Flag Football vs Caldwell");
  });

  it("keeps 'at' for meets and tournaments", () => {
    expect(byUid("vcal_13439-fduknights.com").title).toBe("Men's Golf at Sam Ryder Intercollegiate");
  });

  it("treats 'vs TBA' as no opponent yet", () => {
    const e = byUid("vcal_13558-fduknights.com");
    expect(e.opponent).toBeNull();
    expect(e.title).toBe("Women's Fencing");
  });

  it("decodes &amp; in URLs", () => {
    for (const e of events) expect(e.url ?? "").not.toContain("&amp;");
  });

  describe("all-day events", () => {
    it("start at midnight New York time, whatever the computer's timezone", () => {
      const e = byUid("vcal_13362-fduknights.com"); // DTSTART;VALUE=DATE:20261113
      expect(e.allDay).toBe(true);
      expect(e.startsAt).toBe("2026-11-13T05:00:00.000Z"); // EST = UTC-5
      expect(e.endsAt).toBe("2026-11-14T05:00:00.000Z");
    });

    it("follow daylight saving time (clocks change on Mar 14, 2027)", () => {
      const e = byUid("vcal_13500-fduknights.com"); // Mar 14 to Mar 15
      expect(e.startsAt).toBe("2027-03-14T05:00:00.000Z"); // midnight is still EST
      expect(e.endsAt).toBe("2027-03-15T04:00:00.000Z"); // next midnight is EDT = UTC-4
    });
  });

  it("stores no venue for TBD, and keeps placeholder locations as text", () => {
    expect(byUid("vcal_13495-fduknights.com").venue).toBe("At Higher Seed");
    expect(byUid("vcal_13770-fduknights.com").venue).toBe("Schenectady, N.Y.");
  });
});

describe("splitSummary", () => {
  const prefix = "Fairleigh Dickinson University";

  it.each([
    ["Fairleigh Dickinson University Women's Soccer vs #3 Stonehill - Semifinal", "Women's Soccer", "vs", "Stonehill"],
    ["[W] Fairleigh Dickinson University Men's Basketball vs. LIU", "Men's Basketball", "vs", "LIU"],
    ["Fairleigh Dickinson University Men's Golf at Golfweek Intercollegiate ", "Men's Golf", "at", "Golfweek Intercollegiate"],
    ["Fairleigh Dickinson University Women's Flag Football  Mercy University", "Women's Flag Football", "vs", "Mercy University"],
    ["[N] Fairleigh Dickinson University Men's Cross Country  NCAA Regionals", "Men's Cross Country", "vs", "NCAA Regionals"],
    ["Fairleigh Dickinson University Women's Bowling", "Women's Bowling", "vs", null],
    ["Fairleigh Dickinson University Women's Fencing vs TBA", "Women's Fencing", "vs", null],
  ])("%s", (summary, sport, connector, opponent) => {
    expect(splitSummary(summary, prefix)).toEqual({ sport, connector, opponent });
  });
});

describe("toSportKey", () => {
  it("makes URL-safe keys", () => {
    expect(toSportKey("Women's Track & Field")).toBe("womens-track-field");
    expect(toSportKey("Men's Basketball")).toBe("mens-basketball");
  });
});

describe("zonedMidnightToUtc", () => {
  it("converts midnight in a timezone to UTC, across daylight saving changes", () => {
    expect(zonedMidnightToUtc(2027, 0, 15, "America/New_York").toISOString()).toBe("2027-01-15T05:00:00.000Z");
    expect(zonedMidnightToUtc(2027, 6, 4, "America/New_York").toISOString()).toBe("2027-07-04T04:00:00.000Z");
    expect(zonedMidnightToUtc(2027, 6, 4, "America/Chicago").toISOString()).toBe("2027-07-04T05:00:00.000Z");
    expect(zonedMidnightToUtc(2027, 0, 15, "UTC").toISOString()).toBe("2027-01-15T00:00:00.000Z");
  });
});
