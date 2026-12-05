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

## Rules

- A completed task scores one goal in the active match, once. Undo in that same match cancels the goal.
- The last completed match's `NOW` score becomes the next match's `BEFORE` benchmark.
- Victory = +1, productive draw = 0, defeat or any zero-goal match = −1.
- Scheduled rest never incurs a penalty.
- The initial work schedule is 09:00–21:00, split into eight daily matches. Schedule changes take effect the following local calendar day.
- Match intervals use fixed local wall-clock schedule windows (09:00–10:30, etc.). Creating an account mid-block joins the current block with only its remaining time, rather than inventing earlier matches. No matches completed before account creation are generated.
- Refreshing or reopening the app reconstructs all elapsed active blocks. The engine keeps history without retroactively editing closed scores.

## Storage, constraints, and known limitations

- This is a **local-storage MVP**. Progress persists in the same browser, but **does not synchronize across devices**. Hosting the frontend does not change this. Export JSON from Settings for backups.
- Browser storage can be cleared by the user, browser privacy controls, or device maintenance. There is no import flow or server backup in this version.
- Mutations are serialized using the Web Locks API on supported browsers, mitigating simultaneous writes across open tabs. Browsers without Web Locks use a non-atomic localStorage fallback. A full guarantee against concurrent edits requires a server-side transactional database.
- Match finalization is reconstructed on the next open or tick. There is no background process running when the site is closed. The historical outcome is equivalent to having finalized at the whistle.
- The first scheduled session of a newly created account may have fewer than 90 minutes remaining if opened after kickoff.
- Time scheduling is based on the browser's local timezone. Travel or changing device time can change future local scheduling; authoritative server timestamps and fixed user timezones should be added for the multi-device version.
- Schedule changes apply tomorrow and do not change finalized historical outcomes. Time windows are generated from local wall-clock dates; DST boundaries may have unusual real-time duration.
- The projection is a provisional career delta. The career chart displays it in the same line style as completed points; it is labeled provisional in text.
- This MVP does not implement Supabase auth/sync, account management, installable PWA, or server-side integrity protections.

## Architecture

- `src/engine.ts`: typed domain data, active-hour generation, deterministic reconciliation, scoring, history and stats.
- `src/main.tsx`: responsive UI and storage adapter.
- `src/style.css`: mobile-first visual system and responsive layouts.
- `tests/engine.test.ts`: deterministic match, undo, rollover, downtime, rest and history tests.

### Future cloud migration

Replace `load()` and `mutate()` in `main.tsx` with authenticated database reads and atomic server RPC calls, including unique constraints on `(user_id, match_start)`, goal awards `(user_id, task_id)`, and immutable finalized match rows. A server-scheduled reconciliation process should handle inactive matches independently of client visits. Do not place a Supabase service-role key in the frontend.

## Branding and existing data

MirrorIXI retains the original internal local-storage key to preserve records on the same browser origin. A new deployed URL starts with separate browser storage.
