import type { SchoolFeedConfig } from "./types";

// Home venues confirmed by Brandon on 2026-12-14. Add a venue here when a new
// home location shows up in the feed.
export const fdu: SchoolFeedConfig = {
  slug: "fdu",
  feedTitlePrefix: "Fairleigh Dickinson University",
  homeVenues: [
    // Basketball, fencing, and others
    { name: "Bogota Savings Bank Center", city: "Hackensack, N.J." },
    // Lacrosse, soccer, flag football
    { name: "Macron Stadium", city: "Teaneck, N.J." },
    // Bowling
    { name: "Bowler City", city: "Hackensack, N.J." },
  ],
};
