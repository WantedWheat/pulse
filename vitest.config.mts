import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Deliberately neither New York (Brandon's laptop) nor UTC (Vercel), so code that
    // accidentally depends on the computer's timezone fails here instead of in production.
    env: { TZ: "Pacific/Auckland" },
  },
});
