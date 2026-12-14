/** A venue a school plays home games at. */
export type HomeVenue = {
  /** Venue name as it appears in the calendar feed's LOCATION, e.g. "Macron Stadium". */
  name: string;
  /** City as it appears in the feed, for reference, e.g. "Teaneck, N.J.". */
  city: string;
};

/**
 * Per-school settings for reading that school's athletics calendar feed.
 * Everything school-specific lives here or in the `schools` table, never in code.
 */
export type SchoolFeedConfig = {
  /** Matches `schools.slug` in the database. */
  slug: string;
  /** Text the feed puts before every sport name, e.g. "Fairleigh Dickinson University". */
  feedTitlePrefix: string;
  /** An event is a home game when its location names one of these venues. */
  homeVenues: HomeVenue[];
};
