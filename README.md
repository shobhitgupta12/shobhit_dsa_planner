# PrepOS

Shobhit’s interview preparation workspace runs from 17 December 2026 through 17 June 2027. The [live portfolio view](https://shobhit-prep-os.vercel.app) shows starter data and public coding profile totals. Private records are available only after owner sign-in on a configured deployment. The local app uses the MongoDB service on this computer.

## Windows quick start

Use Node 24 with npm and a running MongoDB Community Server. In PowerShell in this folder, check the service and install the locked dependencies.

```powershell
Get-Service MongoDB
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the local dashboard](http://127.0.0.1:4100). If the service is stopped, start it from Windows Services or run `Start-Service MongoDB` in an elevated PowerShell. For development, stop the production process with Ctrl+C and run `npm.cmd run dev`. Open [Vite](http://127.0.0.1:5173). The dev server proxies API requests to Express.

The default connection is `mongodb://127.0.0.1:27017/shobhit_prep_os`. To override it, copy `.env.example` to `.env`, set `MONGODB_URI` and optionally `PORT`, then restart the processes. Never put credentials in a VITE-prefixed variable. The local server is single-user and bound to loopback. Do not expose it to the internet.

## First session

1. Check [your TUF profile](https://takeuforward.org/profile/shobhitguptaaa) from the DSA tracker. The server refreshes its public counts on demand with a 15-minute cache. The browser requests updates every 15 minutes while open. The profile may have its own delay. If its public markup changes, the tracker reports a refresh failure and keeps earlier counts or the labeled estimates.
2. The [official A2Z sheet](https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet) contained 495 entries on 17 December 2026, including 10 without a difficulty. All start unchecked. Use the LeetCode filter to find linked practice. Complete the matching sheet entry once. Platform totals never increase sheet progress. Check matches manually when titles or links differ.
3. If you know the number of earlier A2Z solves but lack titles, use **Adjust progress**. Reduce that credit as you identify and check individual prior entries. Use historical dates to keep your streak accurate. Deleting an official entry removes it from your list but keeps the sheet denominator at 495. Back up before bulk edits.
4. Rename the three starter projects and customize their cards. CS has 16 starter prompts per subject. Mark a topic ready only after explaining it from memory. Review it the next day. Strong recall increases the interval to 3, 7, 14 and then 30 days. Low recall returns it to one day.

## Sync the signed-in TUF sheet

The public user profile contains aggregate totals only. Sign in on [PrepOS](https://shobhit-prep-os.vercel.app/dsa) and on [Take U Forward](https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet) in the same Brave or Chrome profile. Confirm that you are viewing your own A2Z progress.

- For a one-off import, reload the signed-in sheet, press Ctrl+S, select **Webpage, HTML only**, then choose the file under **DSA tracker → Sync from TUF**. The page is parsed on the device. Keep it private. If the saved file lacks the status data, use the helper.
- For direct fetching, open `brave://extensions` or `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the project's `tuf-sync` directory. Reload PrepOS and use **Sync from TUF → Fetch checked problems**. The helper opens the official A2Z sheet in another tab on request. It passes the checked titles and identifiers to the requesting PrepOS tab. No TUF password, cookies or session tokens are requested.
- Review the matches and confirm. This only marks selected rows. Existing completions, notes and review dates are preserved. TUF's sheet does not give a reliable solve date, so the CSV uses `undated`. These count toward completion without creating fake activity or streaks. Enter historical dates in the problem editor when known. If you have earlier unnamed credit, check the number to deduct before saving.
- Matching uses the official practice slug or lesson ID. A visible checked row lacking an ID must match a unique title. Unsupported or ambiguous entries are skipped. Changes in TUF's page format may require updating the reader.

## SQL & AI

Open [SQL & AI](https://shobhit-prep-os.vercel.app/sql-ai) for SQL, data science, machine learning, deep learning and AI engineering. Each track starts with 11 interview exercises and one mini project. Use the topic editor to add notes, change confidence, or set the next review. The five tracks are available for custom planner goals. Progress appears in Analytics, the dashboard and revision queues, independently of the original roadmap score and default study schedule. Older backups receive the starter checklist when restored.

## Planning and reporting

- Vacation runs through 11 January inclusive. The default six-hour day reserves 120 minutes for Core CS, 90 for MERN and 150 for LeetCode. Sunday practice includes catch-up. Changing vacation hours reallocates the remainder to LeetCode. Under 3½ hours, CS takes priority and the MERN block is shortened. Shorter days can be edited manually.
- From 12 January the defaults are three hours on weekdays and five on weekends. Use Settings for defaults and Study planner for individual commitments, hours and rest days. A saved day stays pinned until reset. Earlier automatic days are reconstructed using current defaults and dated completions.
- Study planner lists the four college electives and their 15 credits. Automatic college weekdays rotate CEE107, CEE115, MHN404 and CH6004 through the existing revision slot from 12 January 2027. Weekends and saved dates keep their own goals. Use Default schedule to disable rotation or select a course to add a study session on a chosen date.
- Required pace divides remaining entries by available practice days. The A2Z planner starts at Sorting (#84) and schedules unchecked problems through #495. Defaults are six per vacation weekday, seven on Saturdays and Sundays, and two per college weekday. Short days scale down the target. Mark earlier problems with Already solved to skip them without using today’s slots. Unfinished items roll over. The full sheet tracker still includes Beginner Problems.
- The schedule comparison follows a straight line between milestones. Projected finish uses recent A2Z completions over up to seven days. It remains pending with no recent solves. Dates use India time.
- Checking a study block credits its allocated minutes. Edit the minutes if actual time differed. This does not create solved entries. Overall completion averages sheet completion, average project checklist progress and CS readiness with equal weights.

## Connect the linked Atlas cluster

From an interactive terminal in this project, run `npm.cmd run connect:atlas`. Enter the Atlas cluster hostname, then the **database** username and password separately. Both credential inputs are hidden. The command encodes the credentials, sends the URI to Vercel as a sensitive Production variable and publishes the current code. It does not change local MongoDB. Sign in on the live site using your PrepOS owner key to verify connectivity. If you intend to replace an existing secret, use `npm.cmd run connect:atlas -- --replace`. The manual alternative is below.

## Backup and cloud setup

Use Settings to download JSON and restore the full workspace. A restore replaces current data after confirmation and validation. Export CSV in DSA tracker to see the accepted columns. A minimal example follows.

```csv
title,done,confidence,notes
Two Sum,2026-12-17,4,"Review the hash map approach"
```

CSV matches exported IDs, normalized titles or matching problem links. Ambiguous links require an ID. JSON preserves all data. A CSV import can change existing entries. Keep backups private.

The Vercel project is `shobhit-prep-os`. React is built with Vite. The Node function in `api/index.js` gates all private routes before handing them to Express.

1. Connect MongoDB Atlas and use a cluster with access from your Vercel runtime. Give a dedicated database user read/write access only to `shobhit_prep_os`. Use a network policy appropriate for your deployment.
2. Set `MONGODB_URI` as a sensitive Production variable in [Vercel project settings](https://vercel.com/shobhitgupta12s-projects/shobhit-prep-os/settings/environment-variables). Use the Atlas driver connection string with URL-encoded credentials. Redeploy with `vercel.cmd deploy --prod --yes`.
3. This deployment already has a sensitive `PREPOS_OWNER_KEY`. Its private copy is in `.vercel/owner-key.txt` on the original computer. Keep it out of source control, chat and screenshots. For a new deployment generate a new random 32-byte hex secret and set it as a sensitive Production variable. Rotate and redeploy if lost or exposed.
4. Choose **Sign in** on the live site and paste the owner key. The browser keeps a 90-day HttpOnly session cookie. Opening the workspace renews it at most once a day. Settings → Sign out revokes this browser’s session. Rotating the production owner key invalidates all sessions. Without Atlas the live site explicitly stays read-only. No data is saved to browser storage as a substitute for MongoDB.
5. Transfer local work using a JSON backup and restore after signing in. Local MongoDB and Atlas are separate unless the local server is also configured with the same Atlas database. There is no automatic merging.

## Architecture and testing

React Router, Tailwind, Lucide and Recharts provide the interface. Express and Mongoose store one versioned workspace with nested projects, cards, topics, problems and daily plans. Zod validates the complete aggregate. Atomic revision checks reject stale edits with HTTP 409. Reload before editing again. Local payloads are limited to 7.9 MB and Vercel may enforce smaller request and response limits. This design is intended for one person.

| Route | Methods |
| --- | --- |
| `/api/profile`, `/api/health` | GET |
| `/api/session` (cloud) | POST to sign in, DELETE to sign out |
| `/api/workspace` | GET or PUT for full restore |
| `/api/settings` | PUT |
| `/api/problems`, `/api/topics`, `/api/learning`, `/api/projects`, `/api/plans` | GET or POST |
| Each collection followed by `/:id` | GET, PUT, DELETE |

Workspace writes require `X-PrepOS: 1`, `If-Match` with the current revision and JSON for requests containing a body. The browser exchanges the owner key for a session with `POST /api/session`. Both session operations require `X-PrepOS: 1`. Private cloud routes accept a valid session cookie or the owner bearer key. A database outage returns an error and never produces a save confirmation.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:layout
```

API tests use isolated random-name databases on the local MongoDB service and remove their own test records. The layout suite uses installed Chrome in headless mode against a read-only fixture on port 4195. It checks all ten pages at 390, 768 and 1440 pixels. Screenshots are in `test-results`. The optional `scripts/catalog.mjs` reads the public TUF syllabus for a fresh seed file. Review changes manually before using it. Existing records are never replaced during application startup.
