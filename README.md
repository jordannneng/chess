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
node test/e2e.cjs dist/index.html out/ # full walkthrough with screenshots
```

- `app/` trainer code and page, `vendor/` chess.js, ts-fsrs, piece set, course data
- `pwa/` service worker, manifest, icons, Inter font (SIL OFL), Supabase project URL + publishable key (public by design)
- `app/cloud.js` sync client (email + password auth), `supabase/schema.sql` the table, row-level security and `push_docs` (newer row wins)

Only `main` deploys to GitHub Pages. Do day-to-day work on a branch and merge when a batch is ready. A new deploy shows an *Update ready* button in the app instead of reloading mid-review.
