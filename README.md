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
node test/lock.cjs                     # a miss stops the line and holds back the moves past it
node test/full_lines.cjs               # reviews play full lines; added moves are shown before they are asked
node test/games_ui.cjs                 # Lichess games against a stand-in Lichess: setting, misses, repeated replies
node test/insight.cjs                  # captured pieces, eval bar and mistake explanations
node tools/icons.cjs                   # redraw the app icons from the board knight
node tools/freq.js                     # refresh vendor/freq.json after changing the courses (needs explorer.lichess.ovh)
node test/e2e.cjs dist/index.html out/ # full walkthrough with screenshots
```

How reviews are scheduled:

- Each card aims for its own recall target, from how often the position comes up when you play your course moves against 1000-1599 rapid players (`vendor/freq.json`, Lichess explorer). 95% if you meet it in 30% of games in that opening, 80% if it is 1 in 200, a log scale between. The retention setting slides the whole range.
- A right answer is Good, or Hard if it took over 5 seconds (`app/judge.js`). Easy is never used. A miss is Again. Time with the app in the background isn't counted.
- A miss ends the line. Moves past it, in every line that goes through it, wait ungraded until you replay the line from move 1 and get that move right. The missed card carries `miss: 1` until then (`app/plan.js`).
- Reviews play a line to its end. A line with fewer than 7 of your moves is only used for a due move that no longer line goes through (`FULL` in `app/plan.js`).
- Lines that stop early are carried on with `tools/extend.json` and `tools/extend.py`, while there is a clear best move worth knowing. A test keeps every line at 6 of your moves or more. A move added to a line you already learned is shown once (`intro: 1` on the card), then asked later in the session.
- When the due cards are done, anything else due before the 4 AM rollover is pulled in.

Your Lichess games (`app/games.js`, `app/games_ui.js`; the installable app only):

- Set a username under Settings > Lichess games. It syncs with the other settings. The app then reads your last 300 blitz, rapid and classical games, and only newer ones after that (on opening, after a sync, or *Check now*). Games stay on the device.
- Each game is followed through its course by position, so other move orders count. Picking another opening (`ENTRY` in `app/games.js`) is not a miss, nor is an alternative in `vendor/alts.json`.
- A wrong move you had learned before the game, and haven't reviewed since, is graded Again at the time the game ended. That locks the line like any other miss. The card carries `gm` until its next review, so the review can say so. Right moves don't change the schedule.
- An uncovered reply is listed once it has turned up 3 times.
- Recall targets blend your own games into `vendor/freq.json`: 50 of your games in a course weigh as much as the Lichess average.

What the board and the notes show (`app/insight.js`):

- Captured pieces the way lichess does it: only the difference, next to the side that is up.
- The eval bar is on through a lesson, and in a review once the line is finished. Evals are precomputed for every position the app can show (`vendor/evals.json`, Stockfish 16), so it works offline.
- A miss explains the course move. If the wrong move is a common one (at least 5% of 100+ Lichess rapid games, 1000-1599), it also says why that move is worse (`vendor/mistakes.json`). After changing the courses run `python3 tools/mistakes.py fetch`, `analyse` and `write`; it lists how many moves still need a note in `tools/mistake_notes.json`.

- `app/` trainer code and page, `vendor/` chess.js, ts-fsrs, piece set, course data
- `pwa/` service worker, manifest, icons, Inter font (SIL OFL), Supabase project URL + publishable key (public by design)
- `app/cloud.js` sync client (email + password auth), `supabase/schema.sql` the table, row-level security and `push_docs` (newer row wins)

Only `main` deploys to GitHub Pages. Do day-to-day work on a branch and merge when a batch is ready. A new deploy shows an *Update ready* button in the app instead of reloading mid-review.
