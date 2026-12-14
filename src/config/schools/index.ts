import { fdu } from "./fdu";
import type { SchoolFeedConfig } from "./types";

export type { HomeVenue, SchoolFeedConfig } from "./types";

const configs: Record<string, SchoolFeedConfig> = {
  [fdu.slug]: fdu,
};

/** Feed settings for a school, looked up by `schools.slug`. */
export function getSchoolFeedConfig(slug: string): SchoolFeedConfig {
  const config = configs[slug];
  if (!config) throw new Error(`No feed config for school "${slug}"`);
  return config;
}
