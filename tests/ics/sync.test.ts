import { describe, expect, it } from "vitest";
import type { ParsedEvent } from "../../src/lib/ics/parse";
import { syncEvents, type EventStore, type FeedEventRow } from "../../src/lib/ics/sync";

type StoredEvent = FeedEventRow & { points: number; is_spotlight: boolean; hidden: boolean };

/** In-memory stand-in for the events table, with the same defaults as the migration. */
function fakeStore(initial: StoredEvent[] = []) {
  const rows = new Map(initial.map((r) => [`${r.school_id}:${r.source_uid}`, { ...r }]));
  const calls = { upserts: [] as FeedEventRow[][], deletes: 0 };
  const store: EventStore = {
    async upsertFeedEvents(batch) {
      calls.upserts.push(batch);
      for (const row of batch) {
        const key = `${row.school_id}:${row.source_uid}`;
        const existing = rows.get(key);
        rows.set(key, existing ? { ...existing, ...row } : { points: 10, is_spotlight: false, hidden: false, ...row });
      }
    },
    async listVisibleSourceUids(schoolId) {
      return [...rows.values()].filter((r) => r.school_id === schoolId && !r.hidden).map((r) => r.source_uid);
    },
    async hideEvents(schoolId, uids) {
      for (const uid of uids) {
        const row = rows.get(`${schoolId}:${uid}`);
        if (row) row.hidden = true;
      }
    },
  };
  const get = (schoolId: number, uid: string) => rows.get(`${schoolId}:${uid}`);
  return { store, calls, get, all: () => [...rows.values()] };
}

function event(uid: string, overrides: Partial<ParsedEvent> = {}): ParsedEvent {
  return {
    sourceUid: uid,
    sport: "Men's Basketball",
    sportKey: "mens-basketball",
    title: "Men's Basketball vs LIU",
    opponent: "LIU",
    startsAt: "2027-01-20T00:00:00.000Z",
    endsAt: "2027-01-20T02:00:00.000Z",
    allDay: false,
    venue: "Hackensack, N.J., Bogota Savings Bank Center",
    isHome: true,
    url: null,
    ...overrides,
  };
}

function stored(uid: string, overrides: Partial<StoredEvent> = {}): StoredEvent {
  return {
    school_id: 1,
    source_uid: uid,
    sport_key: "mens-basketball",
    title: "old title",
    opponent: "LIU",
    starts_at: "2027-01-20T00:00:00.000Z",
    ends_at: null,
    all_day: false,
    venue: null,
    is_home: true,
    url: null,
    points: 10,
    is_spotlight: false,
    hidden: false,
    ...overrides,
  };
}

describe("syncEvents", () => {
  it("inserts new events with the table's defaults", async () => {
    const db = fakeStore();
    const result = await syncEvents(db.store, 1, [event("a"), event("b")]);
    expect(result).toEqual({ upserted: 2, hidden: 0 });
    expect(db.get(1, "a")).toMatchObject({ title: "Men's Basketball vs LIU", points: 10, is_spotlight: false, hidden: false });
  });

  it("updates changed events matched by UID", async () => {
    const db = fakeStore([stored("a", { title: "old title" })]);
    await syncEvents(db.store, 1, [event("a", { title: "Men's Basketball vs NJIT", opponent: "NJIT" })]);
    expect(db.get(1, "a")).toMatchObject({ title: "Men's Basketball vs NJIT", opponent: "NJIT" });
    expect(db.all()).toHaveLength(1);
  });

  it("never sends admin-owned columns, so admin choices survive a sync", async () => {
    const db = fakeStore([stored("a", { points: 20, is_spotlight: true })]);
    await syncEvents(db.store, 1, [event("a")]);

    for (const row of db.calls.upserts.flat()) {
      expect(row).not.toHaveProperty("points");
      expect(row).not.toHaveProperty("is_spotlight");
      expect(row).not.toHaveProperty("hidden");
    }
    expect(db.get(1, "a")).toMatchObject({ points: 20, is_spotlight: true });
  });

  it("hides events that dropped out of the feed instead of deleting them", async () => {
    const db = fakeStore([stored("kept"), stored("gone")]);
    const result = await syncEvents(db.store, 1, [event("kept")]);
    expect(result).toEqual({ upserted: 1, hidden: 1 });
    expect(db.get(1, "gone")).toMatchObject({ hidden: true });
    expect(db.get(1, "kept")).toMatchObject({ hidden: false });
    expect(db.all()).toHaveLength(2);
  });

  it("leaves an event an admin hid hidden, even though it is still in the feed", async () => {
    const db = fakeStore([stored("a", { hidden: true })]);
    await syncEvents(db.store, 1, [event("a")]);
    expect(db.get(1, "a")).toMatchObject({ hidden: true });
  });

  it("only touches the school it is syncing", async () => {
    const db = fakeStore([stored("other", { school_id: 2 })]);
    await syncEvents(db.store, 1, [event("a")]);
    expect(db.get(2, "other")).toMatchObject({ hidden: false });
  });

  it("sends one row per UID when the feed repeats an event", async () => {
    const db = fakeStore();
    await syncEvents(db.store, 1, [event("a", { title: "first" }), event("a", { title: "second" })]);
    expect(db.calls.upserts.flat()).toHaveLength(1);
    expect(db.get(1, "a")?.title).toBe("second");
  });

  it("refuses an empty feed rather than hiding every event", async () => {
    const db = fakeStore([stored("a")]);
    await expect(syncEvents(db.store, 1, [])).rejects.toThrow(/no events/);
    expect(db.get(1, "a")).toMatchObject({ hidden: false });
  });
});
