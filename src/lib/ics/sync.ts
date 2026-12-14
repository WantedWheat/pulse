import type { SupabaseClient } from "@supabase/supabase-js";
import type { ParsedEvent } from "./parse";

/**
 * The columns the feed owns. Admin-owned columns (points, is_spotlight, hidden) are
 * deliberately absent, so a sync never overwrites an admin's choices.
 */
export type FeedEventRow = {
  school_id: number;
  source_uid: string;
  sport_key: string;
  title: string;
  opponent: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  venue: string | null;
  is_home: boolean;
  url: string | null;
};

/** Where events are stored. The real one is Supabase; tests use an in-memory fake. */
export interface EventStore {
  /** Insert new events and update changed ones, matched on (school_id, source_uid). */
  upsertFeedEvents(rows: FeedEventRow[]): Promise<void>;
  /** source_uid of every event for this school that is not hidden. */
  listVisibleSourceUids(schoolId: number): Promise<string[]>;
  /** Set hidden = true. Never deletes: events may have check-ins. */
  hideEvents(schoolId: number, sourceUids: string[]): Promise<void>;
}

export type SyncResult = { upserted: number; hidden: number };

/**
 * Brings a school's events in line with its feed:
 * - new and changed events are upserted by UID (feed columns only)
 * - events that disappeared from the feed are hidden, never deleted
 *
 * An event that comes back after being hidden stays hidden until an admin un-hides it.
 */
export async function syncEvents(store: EventStore, schoolId: number, events: ParsedEvent[]): Promise<SyncResult> {
  // An empty feed almost always means FDU's site had a bad moment, not that the season was cancelled.
  if (events.length === 0) {
    throw new Error("The feed has no events. Refusing to sync, so nothing gets hidden by mistake.");
  }

  // One row per UID (last one wins), or the upsert would try to update a row twice.
  const byUid = new Map(events.map((event) => [event.sourceUid, event]));
  const rows = [...byUid.values()].map((event) => toFeedRow(schoolId, event));

  await store.upsertFeedEvents(rows);

  const visible = await store.listVisibleSourceUids(schoolId);
  const missing = visible.filter((uid) => !byUid.has(uid));
  if (missing.length > 0) await store.hideEvents(schoolId, missing);

  return { upserted: rows.length, hidden: missing.length };
}

export function toFeedRow(schoolId: number, event: ParsedEvent): FeedEventRow {
  return {
    school_id: schoolId,
    source_uid: event.sourceUid,
    sport_key: event.sportKey,
    title: event.title,
    opponent: event.opponent,
    starts_at: event.startsAt,
    ends_at: event.endsAt,
    all_day: event.allDay,
    venue: event.venue,
    is_home: event.isHome,
    url: event.url,
  };
}

const PAGE_SIZE = 1000;
const HIDE_BATCH = 100;

/** EventStore backed by Supabase. Needs a server-side client (secret key): the public API can't write events. */
export function supabaseEventStore(db: SupabaseClient): EventStore {
  return {
    async upsertFeedEvents(rows) {
      const { error } = await db.from("events").upsert(rows, { onConflict: "school_id,source_uid" });
      if (error) throw new Error(`Saving events failed: ${error.message}`);
    },

    async listVisibleSourceUids(schoolId) {
      const uids: string[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await db
          .from("events")
          .select("source_uid")
          .eq("school_id", schoolId)
          .eq("hidden", false)
          .order("id")
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw new Error(`Reading events failed: ${error.message}`);
        uids.push(...data.map((row) => row.source_uid as string));
        if (data.length < PAGE_SIZE) return uids;
      }
    },

    async hideEvents(schoolId, sourceUids) {
      for (let i = 0; i < sourceUids.length; i += HIDE_BATCH) {
        const { error } = await db
          .from("events")
          .update({ hidden: true })
          .eq("school_id", schoolId)
          .in("source_uid", sourceUids.slice(i, i + HIDE_BATCH));
        if (error) throw new Error(`Hiding events failed: ${error.message}`);
      }
    },
  };
}
