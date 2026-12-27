# MirrorIXI

A responsive, football-inspired productivity competition. Tasks are goals, every match is 90 minutes, and each final whistle permanently changes your career position.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`).

## Verify and build

```bash
npm test
npm run build
npm run preview
```

## Deploy

Upload the repository to GitHub, then connect to Vercel or Netlify. Set build command `npm run build` and publish directory `dist`. No API keys are required for the local-only release.

## Practice and competition

- Practice is the default. Task completions add to today's and this week's Best Practices totals and are retained as dated records. The practice panel also shows the all-time daily best and the last seven days of activity. Reopening after inactivity does not create matches or losses.
- Tasks, pinning, and difficulty are shared across modes. A task completion can only be counted once for that task completion; pinned tasks can be completed again on a later local calendar day.
- Competition begins only after selecting Competition and pressing the manual kickoff button. Each match lasts 90 minutes.
- A completed task scores one goal in an active match, once. Undo in that same match cancels the goal.
- The last completed competitive match's `NOW` score becomes the next match's `BEFORE` benchmark.
- Victory = +1, productive draw = 0, defeat or a deliberately completed zero-goal match = −1.
- Ending early records an incomplete match with no position change. A finished match returns to Practice; another match requires another kickoff.
- An active match is stored locally and resumes after refresh. Existing finalized competitive results remain unchanged. Unfinished schedule-generated records from earlier releases are retained as incomplete and do not add a loss.

## Storage, constraints, and known limitations

- This is a **local-storage MVP**. Progress persists in the same browser, but **does not synchronize across devices**. Hosting the frontend does not change this. Export JSON from Settings for backups.
- Browser storage can be cleared by the user, browser privacy controls, or device maintenance. There is no import flow or server backup in this version.
- Mutations are serialized using the Web Locks API on supported browsers, mitigating simultaneous writes across open tabs. Browsers without Web Locks use a non-atomic localStorage fallback. A full guarantee against concurrent edits requires a server-side transactional database.
- Match finalization is reconstructed on the next open or tick. There is no background process running when the site is closed.
- Practice-day grouping uses the browser's local calendar day. Travel or changing device time can change future day boundaries.
- The projection is a provisional career delta. The career chart displays it in the same line style as completed points; it is labeled provisional in text.
- This MVP does not implement Supabase auth/sync, account management, installable PWA, or server-side integrity protections.

## Architecture

- `src/engine.ts`: typed domain data, deterministic match reconciliation, mode switching, scoring, history and stats.
- `src/main.tsx`: responsive UI and storage adapter.
- `src/style.css`: mobile-first visual system and responsive layouts.
- `tests/engine.test.ts`: deterministic match, undo, rollover, downtime, rest and history tests.

### Future cloud migration

Replace `load()` and `mutate()` in `main.tsx` with authenticated database reads and atomic server RPC calls, including unique constraints on `(user_id, match_start)`, goal awards `(user_id, task_id)`, and immutable finalized match rows. A server-scheduled reconciliation process should handle inactive matches independently of client visits. Do not place a Supabase service-role key in the frontend.

## Branding and existing data

MirrorIXI retains the original internal local-storage key to preserve records on the same browser origin. A new deployed URL starts with separate browser storage.
