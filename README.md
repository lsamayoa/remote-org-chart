# Org chart for Remote

An interactive org chart built on Remote's public API. It shows who reports to whom, and points out the records that make the chart wrong.

- **Explore:** expand teams, search by name or title, or filter by department.
- **Inspect:** choose someone to see their details, full reporting line and direct reports.
- **Fix:** open **Data health** to find problems such as people who report to someone who has left.

## Run it locally

You need Node 24 and a Remote sandbox token that starts with `ra_test_`.

```bash
npm install
cp .env.example .env.local   # then add your token
npm run dev
```

Open http://localhost:3000. Without a valid token, the app shows a saved copy of the sandbox data and says so.

| Command | What it does |
|---|---|
| `npm test` | Tests the org rules, API client, layout and failure cases |
| `npm run test:e2e` | Builds the app and tests it in a desktop and a mobile browser, using a mock API with deliberately bad data. Run `npx playwright install chromium` first, and `npm run build` afterwards to go back to real data. |
| `npm run typecheck` | Checks types |
| `npm run snapshot` | Refreshes the saved copy from the sandbox |

## How it works

```
Remote API ──> client ──> project ──> build-org ──> layout ──> React Flow
               retries,   keeps only   one tree,     card
               paging     chart fields data issues   positions
└──────────────── server ───────────────────────┘ └──── browser ────┘
```

| File | Responsibility |
|---|---|
| `src/lib/remote/client.ts` | Calls Remote, follows pages, retries temporary failures |
| `src/lib/remote/project.ts` | Reduces each record to the fields the chart needs |
| `src/lib/org/build-org.ts` | Builds the tree and finds data problems |
| `src/lib/org/layout.ts` | Positions the cards |
| `src/lib/org/transition.ts` | Animates cards between two layouts |
| `src/lib/load-org.ts` | Caches the data and falls back to the saved copy |
| `src/components/` | The interface |

### Main decisions

**Bulk endpoint.** `GET /v1/employments` does not return managers. Fetching each person separately would take hundreds of calls, which Remote's sync guide advises against. `GET /v1/employments/bulk` returns managers for all 242 sandbox records in 5 calls.

**Privacy.** Bulk records include bank, address and contract data. The server keeps only name (preferred and full), title, department, country, employment state and manager. The token and raw records never reach the browser or the cache.

**Caching and outages.** Data is refreshed at most every 5 minutes, so page views do not cause API calls. If a refresh fails, the last good data stays up. If there is none, the app shows the saved copy with a notice.

**Own layout code.** A standard tree layout puts a team of 27 on one very wide row. A small custom layout stacks people without open branches into a grid instead.

**Department filter.** Only people in the department are shown. Someone whose manager works elsewhere sits directly under the department card, and their own card still names that manager.

**Transitions.** Teams grow out of their manager and fold back in, and the card you click stays where it is. Animation is turned off for people who prefer reduced motion.

### Edge cases

| Case | What happens |
|---|---|
| No manager | Shown directly under the company |
| Manager who isn't in Remote | Shown under a card for that manager |
| Circular reporting, unknown manager or archived manager | Shown under "Needs attention" |
| Marked active, but employment has ended | Stays in place with a badge, so their team is not lost. They and their reports are flagged. |
| Rehired, with an old end date still on record | The old end date is ignored |
| Marked active, but not started yet | Badged "Not started" and counted as joining |
| Manager has an end date | Their reports are flagged before the manager leaves |
| Still onboarding after the start date | Flagged in Data health |
| Missing title or department | Labelled as missing and listed in Data health |
| Archived | Hidden |
| Unreadable record | Skipped and counted, without breaking the chart |

The sandbox has no circular, unknown, archived or external managers among current staff, so automated tests cover those cases.

### When Remote fails

| Case | What happens |
|---|---|
| Server error, dropped connection, timeout or cut-off reply | Tried up to 3 times |
| Rate limit | Waits as long as Remote asks, up to 10 seconds, then retries |
| Rejected token or other 4xx | Fails at once, because retrying cannot help |
| One page fails, or the pages never end | The whole load fails, so a partial chart is never shown |
| Unexpected response format | The load fails, and logs contain no response data |
| Any failed load | The last good data, or the saved copy with a notice |

## Checked against Remote's own org chart

I compared this chart with the one in Remote's sandbox dashboard on 24 December 2026, matching people by employment ID.

- All 187 people on Remote's chart are here, with the same managers, names, titles and departments.
- This chart shows 30 more: 14 whose employment has ended, and 16 with no manager and no reports. Remote's chart leaves both groups out.
- 11 people report to someone who has left. Remote's chart places them at the top level. This one keeps them under that manager and flags them.

The comparison led to one change: people are now shown by their preferred name, and search finds both names.

## Deploy to Vercel

1. Import the GitHub repository in Vercel. No build settings need changing.
2. Add `REMOTE_API_TOKEN` as an environment variable for Production, and mark it as sensitive.
3. Deploy, then check that the header says "Updated from Remote".
4. Optionally, test the live site: `BASE_URL=https://your-app.vercel.app npm run test:e2e`. Tests that need the mock API are skipped.

To replace the token, update the variable and redeploy. The API address defaults to the sandbox. Set `REMOTE_API_URL` to change it.

## Assumptions and limits

- The demo is public because it holds sandbox data. Real employee data would need sign-in and role-based access.
- One token means one company. Supporting several would need Remote's OAuth flow and separate caches.
- "Not started" means the provisional start date is in the future.
- If refreshes keep failing, the header shows the time of the last good data but no extra warning.
- "Employment ended" means the lifecycle stage is `offboarded` or the termination date has passed.
- Changes in Remote can take 5 minutes or more to appear. The next step would be webhooks that refresh the cache.
- The whole tree is sent to the browser. That suits hundreds of people, but tens of thousands would need loading by branch.

## Notes on the Remote API

Observed in the sandbox on 24 December 2026:

- The workforce sync guide doesn't mention the bulk endpoint, although it solves the problem the guide warns about.
- The rate limit guide says 300 requests per minute, while response headers showed about 1,000.
- 14 people had the status `active` with the lifecycle stage `offboarded` and a termination date in the past. 11 current people reported to them.
- 53 more people had the status `active` although their start date was still in the future.

See [the build spec](docs/SPEC.md) for scope and [how AI was used](AI_WORKFLOW.md).
