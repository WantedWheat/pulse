import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { EventStore, FeedEventRow } from "../../src/lib/ics/sync";
import { syncSchools, type SchoolToSync } from "../../src/lib/sync/run";

const fixture = readFileSync("tests/fixtures/fdu-calendar.ics", "utf8");

const fdu: SchoolToSync = { id: 1, slug: "fdu", ics_url: "https://example.test/fdu.ics", timezone: "America/New_York" };

/** Records what would be written to the events table. */
function recordingStore() {
  const saved: FeedEventRow[] = [];
  const store: EventStore = {
    async upsertFeedEvents(rows) {
      saved.push(...rows);
    },
    async listVisibleSourceUids() {
      return [];
    },
    async hideEvents() {},
  };
  return { store, saved };
}

describe("syncSchools", () => {
  it("fetches, parses and saves a school's feed", async () => {
    const { store, saved } = recordingStore();
    const fetched: string[] = [];
    const results = await syncSchools([fdu], {
      store,
      fetchFeed: async (url) => {
        fetched.push(url);
        return fixture;
      },
    });

    expect(fetched).toEqual([fdu.ics_url]);
    expect(results).toEqual([{ slug: "fdu", ok: true, upserted: saved.length, hidden: 0 }]);
    expect(saved.length).toBeGreaterThan(100);
    expect(saved.every((row) => row.school_id === fdu.id)).toBe(true);
  });

  it("reports a failing feed without stopping other schools", async () => {
    const { store, saved } = recordingStore();
    const broken: SchoolToSync = { ...fdu, id: 2, ics_url: "https://example.test/down.ics" };
    const results = await syncSchools([broken, fdu], {
      store,
      fetchFeed: async (url) => {
        if (url === broken.ics_url) throw new Error("Feed returned HTTP 503");
        return fixture;
      },
    });

    expect(results[0]).toEqual({ slug: "fdu", ok: false, error: "Feed returned HTTP 503" });
    expect(results[1]).toMatchObject({ slug: "fdu", ok: true });
    expect(saved.every((row) => row.school_id === fdu.id)).toBe(true);
  });

  it("reports a school with no feed config instead of throwing", async () => {
    const { store } = recordingStore();
    const unknown: SchoolToSync = { ...fdu, id: 3, slug: "nowhere" };
    const results = await syncSchools([unknown], { store, fetchFeed: async () => fixture });

    expect(results).toEqual([{ slug: "nowhere", ok: false, error: 'No feed config for school "nowhere"' }]);
  });

  it("reports an empty feed as a failure, so nothing gets hidden by mistake", async () => {
    const { store } = recordingStore();
    const empty = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n";
    const [result] = await syncSchools([fdu], { store, fetchFeed: async () => empty });

    expect(result.ok).toBe(false);
  });
});
