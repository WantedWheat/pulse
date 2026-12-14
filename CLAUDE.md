# Pulse: project notes for Claude Code

Claude Code reads this file automatically at the start of every session. Keep it short and current.

## What this is

Pulse is a mobile-first web app (installable as a PWA) that gets student-athletes to show up for each other's home games. I (Brandon) own and build it. FDU is the pilot school, and its SAAC runs the program on campus through admin accounts. At FDU the program is called the Checkmate Challenge (a nod to SAAC's 2011 program); keep that name for FDU's program only, not the app. Athletes check in at home games, earn points for their team, and teams compete on a leaderboard. It also gives SAAC and athletics staff one place to tell athletes what's coming up.

Later phases: open it to all FDU students, then clubs and organizations, then other mid-major schools.

Before building any feature, read `docs/PRD.md` (what and why) and `docs/ROADMAP.md` (milestones and what's in or out of scope).

## How to work with me

- I'm Brandon, a solo developer and finance student learning to code by building this. The first time a new concept comes up, explain it in plain language, and tell me *why* you picked an approach over the alternatives.
- For any change bigger than one file, propose a plan first and wait for my OK.
- One GitHub issue = one branch = one small pull request.
- When you finish a task, summarize what changed, how I can test it by hand, and anything I should understand before merging.
- If I ask for something on the "Later" list (bottom of this file) before launch, remind me it's on that list and ask if I'm sure.

## Stack

- **Next.js** (App Router) + **TypeScript**
- **Tailwind CSS** for styling
- **Supabase**: Postgres database, Auth (email one-time code), Row Level Security
- **Vercel** hosting, with a preview deploy for every pull request
- **GitHub Actions** scheduled workflow that calls a protected API route to sync the calendar daily (this also keeps the free Supabase project from pausing)
- **Vitest** for tests
- Libraries: an established ICS parser (for example `node-ical`) instead of hand parsing; `qrcode` for generating QR codes

## Conventions

- Branch names: `feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`
- Issues live in two GitHub milestones: **MVP** (in build order; issue numbers follow the order) and **Later**. Labels: `task` = non-code work (field tests, outreach, slides) with no branch or PR, closed by hand; `chore` = tooling, setup or docs; `later` = not before launch (goes in the Later milestone). Feature issues have no label.
- Commit messages: short, imperative, with the issue number, for example `Add ICS importer (#4)`
- Never commit secrets. Keys live in `.env.local` (gitignored). List variable *names*, not values, in `.env.example`.
- Database changes only through migration files in `supabase/migrations/`. Never edit the production database by hand.
- Every table has Row Level Security policies. Users read and write only their own rows unless they are admins.
- Every table that holds school data has a `school_id` column, so adding other schools later doesn't need a rewrite.
- Nothing school-specific in the code. School name, email domain, venues, colors and feed URL live in the database or a per-school config, so a new school is a new row, not a code change.
- Store times in UTC (`timestamptz`); display them in `America/New_York`.
- Design for a phone held in one hand at a loud game: big buttons, few taps.

## What must have tests

- ICS parsing, run against the saved fixture `tests/fixtures/fdu-calendar.ics`
- Home/away detection (by venue, not by the word "vs")
- Check-in validation: token expiry, event time window, own-team rule, duplicate check-in
- Points and leaderboard math, including the per-roster team score

## Commands

Fill these in as the project grows.

- `npm run dev`: local dev server at http://localhost:3000
- `npm run build`: production build (run before opening a PR; Vercel runs the same build)
- `npm run lint`: lint
- `npm test`: run all tests once (Vitest; files in `tests/`, timezone pinned to Pacific/Auckland on purpose). `npm run test:watch` re-runs on save
- `npx supabase migration new <name>`: create a new migration file in `supabase/migrations/` (the CLI is a pinned dev dependency; config is `supabase/config.jsonc`)
- `npx supabase db push --remote --dry-run`, then `npx supabase db push --remote`: apply migrations to the linked (real) project, only from `main` after the PR is merged. Without `--remote`, CLI v3 targets a local Docker database
- `npx supabase migration list --remote`: compare local migration files with what the real project has applied

Supabase projects: `pulse-dev` (ref `xdfihtskauovpzzkoouj`) is for trying migrations first; the real project (ref `lrnqpyihfpeaxxosvkbj`) only gets migrations through `db push` from `main`. No local Docker stack yet.

## Next.js version notes

App code lives in `src/app/`. Next.js writes these notes and re-adds them during `next dev`:

@AGENTS.md

## Later (not before launch)

Native iOS/Android apps, other schools, a general-student mode, a prize store, push notifications, chat or social features, GroupMe bot.
