# Opening trainer

A chess opening trainer built on spaced repetition (FSRS). Short lessons teach a line, then reviews have you play your moves from move 1 on a schedule. Courses: the Sicilian (Najdorf) as Black and the Scotch Game as White.

It installs as an app and works offline:

- **iPhone:** open the site in Safari, tap Share, then *Add to Home Screen*.
- **Mac:** open the site in Safari and choose File > *Add to Dock* (or use Chrome's install button in the address bar).

Progress lives on the device and syncs through Supabase once you sign in (Settings > Sync, email and password). Settings > *Move progress between devices* exports and imports a file too.

## Working on it

```
python3 build.py                       # dist/ : the installable app
python3 build.py --artifact out.html   # one-page build for the Claude artifact prototype
node --test test/*.test.js             # unit tests
node test/offline.cjs                  # offline + update check (needs Playwright, run after build)
node test/sync_ui.cjs                  # two devices signing in and syncing against a stand-in server
node test/premove.cjs                  # premoves in a review: set, played after the reply, cancelled, dropped
node test/lesson_nav.cjs               # lesson step buttons and Why not? navigation
node test/grading.cjs                  # speed grading and pulling later-today cards early
node tools/freq.js                     # refresh vendor/freq.json after changing the courses (needs explorer.lichess.ovh)
node tools/lookalikes.js               # engine-check near-identical positions after changing the courses (needs Stockfish)
node test/e2e.cjs dist/index.html out/ # full walkthrough with screenshots
```

How reviews are scheduled:

- Each card aims for its own recall target, from how often the position comes up when you play your course moves against 1000-1599 rapid players (`vendor/freq.json`, Lichess explorer). 95% if you meet it in 30% of games in that opening, 80% if it is 1 in 200, a log scale between. The retention setting slides the whole range.
- A right answer is Good, or Hard if it took over 5 seconds (`app/judge.js`). Easy is never used. A miss is Again. Time with the app in the background isn't counted.
- When the due cards are done, anything else due before the 4 AM rollover is pulled in.

Similar positions must not contradict each other. The same position always has one answer, and when two positions differ only by a move or two of yours, a move that is right in one and sound in the other (under half a pawn worse) is never a miss: use one answer for both, or list the other in `vendor/alts.json`. `test/lookalikes.test.js` enforces this, and a failure stops the deploy.

- `app/` trainer code and page, `vendor/` chess.js, ts-fsrs, piece set, course data
- `pwa/` service worker, manifest, icons, Inter font (SIL OFL), Supabase project URL + publishable key (public by design)
- `app/cloud.js` sync client (email + password auth), `supabase/schema.sql` the table, row-level security and `push_docs` (newer row wins)

Only `main` deploys to GitHub Pages. Do day-to-day work on a branch and merge when a batch is ready. A new deploy shows an *Update ready* button in the app instead of reloading mid-review.
