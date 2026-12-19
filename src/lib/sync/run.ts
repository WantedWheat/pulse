import type { SupabaseClient } from "@supabase/supabase-js";
import { getSchoolFeedConfig } from "../../config/schools";
import { parseFeed } from "../ics/parse";
import { syncEvents, type EventStore } from "../ics/sync";

/** The `schools` columns the sync needs. */
export type SchoolToSync = { id: number; slug: string; ics_url: string; timezone: string };

export type SchoolSyncOutcome =
  | { slug: string; ok: true; upserted: number; hidden: number }
  | { slug: string; ok: false; error: string };

export type SyncDeps = {
  store: EventStore;
  /** Downloads a feed and returns its text. Tests pass a fake. */
  fetchFeed: (url: string) => Promise<string>;
};

/**
 * Syncs each school in turn. One school failing (feed down, bad config) doesn't stop the
 * others; its error is reported in the results instead.
 */
export async function syncSchools(schools: SchoolToSync[], deps: SyncDeps): Promise<SchoolSyncOutcome[]> {
  const outcomes: SchoolSyncOutcome[] = [];
  for (const school of schools) {
    try {
      const config = getSchoolFeedConfig(school.slug);
      const text = await deps.fetchFeed(school.ics_url);
      const events = parseFeed(text, config, school.timezone);
      const { upserted, hidden } = await syncEvents(deps.store, school.id, events);
      outcomes.push({ slug: school.slug, ok: true, upserted, hidden });
    } catch (error) {
      outcomes.push({ slug: school.slug, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return outcomes;
}

const FEED_TIMEOUT_MS = 20_000;

/** Downloads a feed, giving up after 20 seconds so a slow athletics site can't hang the sync. */
export async function fetchFeed(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Pulse calendar sync" },
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
  return response.text();
}

/** Every school that has a feed URL. */
export async function listSchoolsToSync(db: SupabaseClient): Promise<SchoolToSync[]> {
  const { data, error } = await db
    .from("schools")
    .select("id, slug, ics_url, timezone")
    .not("ics_url", "is", null)
    .order("id");
  if (error) throw new Error(`Reading schools failed: ${error.message}`);
  return data as SchoolToSync[];
}
