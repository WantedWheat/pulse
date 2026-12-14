# Pulse: Winter Break Roadmap

**Target:** MVP live for the first week of spring classes (classes begin **Tue Jan 19, 2027**).
**Rule:** feature freeze on **Sat Jan 16**. After that, only bug fixes. New ideas go in a GitHub issue labeled `later`.

Each checkbox below is a **GitHub Issue** (#13 to #42), all in one **MVP** milestone, due **Mon Dec 28** (the build target; January items are real-game testing and launch prep). Anything not needed for launch goes in the **Later** milestone with the `later` label. Non-code checkboxes (games, outreach, slides) carry the `task` label and need no branch or PR.

Game dates and times come from the fduknights.com schedule as of Dec 10, 2026. Confirm them in the app as the season goes on, since schedules change.

---

## How every issue gets done

1. Pick the next issue. Create a branch: `git switch -c feat/<name>`
2. In Claude Code, start in **plan mode**. Read the plan and push back on anything you don't understand.
3. Let it build. Run the app and click through it yourself.
4. Add or update tests for anything in the "must have tests" list in CLAUDE.md.
5. Open a pull request. **Read the whole diff.** Ask Claude to explain any line you can't explain yourself.
6. Check the Vercel preview link on your phone.
7. Merge to `main`. It deploys automatically. `main` should always work.

---

## M0: Setup (Dec 10 to 16, finals week; one hour max)

Code:
- [x] Create the GitHub repo `pulse` and add these starter docs
- [x] Create accounts: Vercel and Supabase (sign in with GitHub)

## M1: The calendar is live (Dec 17 to 23)

Ship something on day one, even if it's ugly.
- [x] Scaffold Next.js + TypeScript + Tailwind; deploy "hello world" to Vercel
- [x] Supabase project; first migration (schools, teams, events)
- [x] Save `fdu-calendar.ics` as a test fixture
- [x] ICS importer: parse, detect sport/opponent/home, upsert by UID, with tests
- [ ] Protected API route `/api/sync`, plus a daily GitHub Actions workflow that calls it
- [ ] Calendar page: "This week's home games," list by date, filter by sport and Home/Away
- [ ] Seed the teams table (all FDU teams, with roster sizes from fduknights.com)

**Done when:** you can send a friend a link that shows every FDU event, correct and up to date.

## M2: Accounts and check-in (Dec 24 to 30; lighter week, it's Christmas)

- [ ] Sign-in with a 6-digit email code, limited to `@student.fdu.edu`
- [ ] Set up a real email sender (custom SMTP) in Supabase, **raise the auth email rate limit above the default 30 an hour**, and test sign-in emails to several `@student.fdu.edu` addresses (check they don't land in spam). *Moved up from M5: the built-in sender only reaches your own Supabase team, so the field-test host and beta testers couldn't sign in without it.*
- [ ] First-run screen: pick team and display name
- [ ] Set up local Supabase in Docker (step-by-step instructions in issue #17)
- [ ] Migration: profiles and check-ins, with Row Level Security policies
- [ ] Host Mode: a rotating QR code (HMAC token, 30-second slots)
- [ ] Check-in route with every validation rule from PRD section 5, with tests
- [ ] **Field test: Mon Dec 28, men's basketball vs Manhattanville, 12 p.m., Bogota Savings Bank Center.** Check yourself in with a friend acting as host. Write down everything that was awkward.

**Done when:** a real check-in worked at a real game.

## M3: Points, leaderboards, admin (Dec 31 to Jan 6)

- [ ] Points: 10 per home game, double for spotlight games, no points at your own team's game
- [ ] Team leaderboard (points per rostered athlete) and individual top 10
- [ ] "My points" page with check-in history
- [ ] Admin page: roster sizes, spotlight games, point values, hide events, host roles
- [ ] Announcements: admins post, everyone sees them on the home screen
- [ ] CSV export of check-ins
- [ ] Make it installable: PWA manifest and icon, so "Add to Home Screen" works

**Done when:** an admin who isn't you can run a game night from the admin page.

## M4: Beta (Jan 7 to 13)

- [ ] Recruit 5 to 10 beta testers (teammates or SAAC exec), as many teams as possible
- [ ] **Beta game: Fri Jan 8, men's basketball vs Chicago State, 7 p.m.** Everyone checks in.
- [ ] Watch people use it without helping them. Fix the top 3 problems.
- [ ] **Pitch the athletic director and athletics marketing, with the working app on your phone.** Ask for: (1) their blessing and branding OK, (2) merch prizes through marketing, (3) a staff admin, (4) a mention in athletics communications. Make clear that you own the app and FDU is the pilot school, then send a short email afterward confirming what you agreed.

## M5: Launch prep (Jan 14 to 19)

- [ ] **Second beta: Thu Jan 14 vs Le Moyne and Sat Jan 16 vs Mercyhurst** (men's basketball, 7 p.m. both nights)
- [ ] **Feature freeze, Sat Jan 16**
- [ ] Privacy page and a short "How it works" screen
- [ ] **Rep kit** for SAAC reps: a sign-up QR code, a 3-sentence explainer, and the ask ("get your team signed up at practice this week")
- [ ] A short SAAC slide or announcement for the first spring meeting
- [ ] Check that nothing breaks with 50 people checking in within one minute

## Launch: spring semester

| Date | Game | Plan |
|---|---|---|
| First SAAC meeting of spring | (none) | Reps sign up on the spot, then sign up their teams at practice that week |
| Wed Jan 20, 7 p.m. | Women's basketball vs New Haven | First live game. Small and calm, a good shakedown. |
| Sat Jan 23, 2 p.m. | Women's basketball vs Central Connecticut | |
| Thu Jan 28, 7 p.m. | Men's basketball vs Wagner | |
| **Sat Jan 30** | **Doubleheader vs Stonehill: women's 2 p.m., men's 5 p.m.** | **Launch Day.** Double points; first leaderboard post that evening. |
| Sat Feb 13, 12 p.m. | Women's lacrosse vs La Salle (Teaneck) | Spotlight game |
| Mon Feb 22, 4 p.m. | Women's flag football vs Caldwell (Teaneck) | Spotlight game |

**Every week after launch:**
- Monday: post the team leaderboard (SAAC Instagram story and the reps' group chat)
- Pick 1 or 2 spotlight games for teams that rarely draw a crowd
- Check the numbers: sign-ups, people who've checked in at least once, check-ins per game
- One small improvement per week, chosen from what users actually complain about

**Spring checkpoint (mid-March):** 100+ sign-ups? Half of them with a check-in? If yes, start planning phase 2: all FDU students, with marketing's giveaways running through the app.
