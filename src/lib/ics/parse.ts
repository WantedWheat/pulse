import ical from "node-ical";
import type { SchoolFeedConfig } from "../../config/schools/types";

/** One event from the feed, cleaned up and ready to store. Times are ISO strings in UTC. */
export type ParsedEvent = {
  sourceUid: string;
  sport: string;
  sportKey: string;
  title: string;
  opponent: string | null;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  venue: string | null;
  isHome: boolean;
  url: string | null;
};

type FeedDate = Date & { dateOnly?: true };

/** Parses a school's ICS feed. `timezone` (from `schools.timezone`) is used for all-day events. */
export function parseFeed(icsText: string, config: SchoolFeedConfig, timezone: string): ParsedEvent[] {
  const calendar = ical.sync.parseICS(icsText);
  const events: ParsedEvent[] = [];

  for (const item of Object.values(calendar)) {
    if (!item || item.type !== "VEVENT") continue;

    const summary = textOf(item.summary);
    const location = textOf(item.location);
    const { sport, connector, opponent } = splitSummary(summary, config.feedTitlePrefix);
    const allDay = item.datetype === "date";

    events.push({
      sourceUid: item.uid,
      sport,
      sportKey: toSportKey(sport),
      title: opponent ? `${sport} ${connector} ${opponent}` : sport,
      opponent,
      startsAt: toUtcIso(item.start, allDay, timezone),
      endsAt: item.end ? toUtcIso(item.end, allDay, timezone) : null,
      allDay,
      venue: cleanLocation(location),
      isHome: isHomeVenue(location, config),
      url: item.url ? decodeEntities(item.url.trim()) : null,
    });
  }

  return events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Home = the location names one of the school's home venues.
 * Never decided by the word "vs": many "vs" events are at neutral or away sites.
 */
export function isHomeVenue(location: string | null | undefined, config: SchoolFeedConfig): boolean {
  if (!location) return false;
  const haystack = normalize(location);
  return config.homeVenues.some((venue) => haystack.includes(normalize(venue.name)));
}

/**
 * "[W] Fairleigh Dickinson University Women's Soccer vs #3 Stonehill - Semifinal"
 *   → sport "Women's Soccer", opponent "Stonehill"
 * Handles "vs", "at", and titles that separate sport and opponent with a double space.
 */
export function splitSummary(
  summary: string,
  feedTitlePrefix: string,
): { sport: string; connector: "vs" | "at"; opponent: string | null } {
  let text = summary.replace(/^\s*\[[^\]]*\]\s*/, ""); // result prefix: [W], [L], [T], [N]
  if (text.startsWith(feedTitlePrefix)) text = text.slice(feedTitlePrefix.length);
  text = text.trim();

  // "Sport vs Opponent", "Sport at Meet"
  const worded = text.match(/^(.+?)\s+(vs\.?|at)\s+(.+)$/i);
  if (worded) {
    const connector = worded[2].toLowerCase() === "at" ? "at" : "vs";
    return { sport: collapse(worded[1]), connector, opponent: cleanOpponent(worded[3]) };
  }

  // "Sport  Opponent" (flag football titles have no "vs")
  const spaced = text.match(/^(.+?)\s{2,}(.+)$/);
  if (spaced) return { sport: collapse(spaced[1]), connector: "vs", opponent: cleanOpponent(spaced[2]) };

  return { sport: collapse(text), connector: "vs", opponent: null };
}

function cleanOpponent(raw: string): string | null {
  const opponent = collapse(
    raw
      .replace(/\s+-\s+.*$/, "") // " - Semifinal"
      .replace(/^(?:#|No\.\s*)\d+\s+/i, ""), // "#3 Stonehill"
  );
  // The feed uses "vs TBA" before an opponent is known.
  return opponent && !/^(TBA|TBD)$/i.test(opponent) ? opponent : null;
}

/** "Women's Track & Field" → "womens-track-field" */
export function toSportKey(sport: string): string {
  return sport
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "Hackensack, N.J. , Bowler City " → "Hackensack, N.J., Bowler City". "TBD" and empty → null. */
function cleanLocation(location: string): string | null {
  const cleaned = collapse(location.replace(/\s+,/g, ","));
  return cleaned && cleaned.toUpperCase() !== "TBD" ? cleaned : null;
}

/**
 * All-day dates: node-ical builds them at midnight in the *computer's* timezone, so the
 * same feed would give different times on a laptop and on Vercel. Read the calendar date
 * back with local getters and anchor it to midnight in the school's timezone instead.
 */
function toUtcIso(date: FeedDate, allDay: boolean, timezone: string): string {
  if (!allDay) return date.toISOString();
  return zonedMidnightToUtc(date.getFullYear(), date.getMonth(), date.getDate(), timezone).toISOString();
}

/** Midnight on a calendar date in `timezone`, as a UTC instant. Handles daylight saving time. */
export function zonedMidnightToUtc(year: number, monthIndex: number, day: number, timezone: string): Date {
  const asUtc = Date.UTC(year, monthIndex, day);
  let guess = asUtc - offsetMs(asUtc, timezone);
  guess = asUtc - offsetMs(guess, timezone); // second pass in case the offset differs at the guess
  return new Date(guess);
}

/** How far `timezone` is ahead of UTC at a given instant, in milliseconds (New York in winter: -5h). */
function offsetMs(instant: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wallClockAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return wallClockAsUtc - Math.floor(instant / 1000) * 1000;
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "val" in value) return String((value as { val: unknown }).val);
  return "";
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function normalize(text: string): string {
  return collapse(text).toLowerCase();
}
