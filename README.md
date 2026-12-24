# Org chart for Remote

An interactive org chart built on Remote's public API. It shows who reports to whom, and points out the records that make the chart wrong.

**Live app: https://remote-org-chart-ruddy.vercel.app** (no sign-in needed)

- **Explore:** expand teams, search by name or title, filter by department, or hide people who left.
- **Inspect:** choose someone to see their details, full reporting line and direct reports.
- **Fix:** open **Data health** to find problems such as people who report to someone who has left.

![The org chart, with one team open](docs/screenshot.png)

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
| `npm test` | Runs all unit tests: domain rules, API client and failure cases |
| `npm run test:domain` | Runs only the domain rules in `tests/domain/`: employment status, data cleaning, reporting lines, search, layout and transitions |
| `npm run test:e2e` | Builds the app and tests it in a desktop and a mobile browser, using a mock API with deliberately bad data. Run `npx playwright install chromium` first, and `npm run build` afterwards to go back to real data. |
| `npm run typecheck` | Checks types |
| `npm run snapshot` | Refreshes the saved copy from the sandbox |

GitHub runs the type check, all tests, the production build and security scans on every push and pull request, and once a week. The scans look for vulnerable packages, leaked secrets and risky code. They need no Remote token. See `.github/workflows/checks.yml`.

## How it works

```
Remote API ──> client ──> project ──> build-org ──> layout ──> React Flow
               retries,   keeps only   one tree,     card
               paging     chart fields data issues   positions
└──────────────── server ───────────────────────┘ └──── browser ────┘
```

For an illustrated version, open [docs/data-flow.html](docs/data-flow.html) in a browser.

| File | Responsibility |
|---|---|
| `src/lib/remote/client.ts` | Calls Remote, follows pages, retries temporary failures |
| `src/lib/remote/project.ts` | Reduces each record to the fields the chart needs |
| `src/lib/org/lifecycle.ts` | Works out where someone is in their employment |
| `src/lib/org/build-org.ts` | Builds the tree |
| `src/lib/org/issues.ts` | Lists the data problems, one rule per line |
| `src/lib/org/layout.ts` | Positions the cards |
| `src/lib/org/search.ts` | Finds people by name or title |
| `src/lib/org/transition.ts` | Animates cards between two layouts |
| `messages/en.json` | All the text in the app |
| `src/i18n/request.ts` | Chooses the language and time zone for next-intl |
| `src/lib/load-org.ts` | Loads the data, or the saved copy if a build cannot |
| `src/components/` | The interface |

### Main decisions

**Next.js and React Flow.** Next.js keeps the token on the server and gives caching, the page and hosting in one project. React Flow handles panning, zooming and drawing, so only the layout is custom.

**Bulk endpoint.** `GET /v1/employments` does not return managers. Fetching each person separately would take hundreds of calls, which Remote's sync guide advises against. `GET /v1/employments/bulk` returns managers for all 242 sandbox records in 5 calls.

**Privacy.** Bulk records include bank, address and contract data. The server keeps only name (preferred and full), title, department, country, employment state and manager. The token and raw records never reach the browser or the cache.

**Caching and outages.** The page is cached and rebuilt at most every 5 minutes, so page views do not cause API calls. If a rebuild fails, the last good page stays up. If its data is over 15 minutes old, the page asks for a newer version, and shows a warning if there is none. If Remote is down during a deployment, the app starts with the saved copy and a notice. The saved copy is the demo company, so it is only used with the sandbox address. With any other address, the build fails and the previous deployment stays up.

**Polling instead of webhooks.** Remote's sync guide recommends one full load followed by webhooks, and says that re-listing on a timer "is not the sync mechanism". This app re-lists anyway: a refresh takes six calls, only runs when someone visits, and needs no database or public endpoint. I would switch to webhooks when changes must appear within seconds, or when there are many customers or several thousand people. An occasional full load would stay as a backstop.

**REST instead of MCP.** I tested Remote's MCP server against the same company. See the results below.

**Own layout code.** A standard tree layout puts a team of 27 on one very wide row. A small custom layout stacks people without open branches into a grid instead.

**Department filter.** Only people in the department are shown. Someone whose manager works elsewhere sits directly under the department card, and their own card still names that manager.

**Ready for other languages.** The app is in English. All its text is in `messages/en.json`, and components read it with `t("search.label")` from [next-intl](https://next-intl.dev), which also handles plurals, numbers and dates. An unknown key is a type error, and a test swaps in a pretend language to find text left in the panels, header and notices. To add a language, add a file next to `en.json` and choose it in `src/i18n/request.ts`. Letting visitors choose, and mirroring the chart for right-to-left languages, are not built.

**Transitions.** Without animation, everything jumped when a team opened or closed, and it was hard to keep your place. Now teams grow out of their manager and fold back in, and the card you click stays where it is. Animation is turned off for people who prefer reduced motion.

### Edge cases

| Case | What happens |
|---|---|
| No manager | Shown directly under the company |
| Manager who isn't in Remote | Shown under a card for that manager |
| Circular reporting, unknown manager or archived manager | Shown under "Needs attention" |
| Marked active, but employment has ended | Stays in place with a badge, so their team is not lost. They and their reports are flagged. |
| People who left are hidden | Their reports move directly under the company, and their cards still name the manager who left |
| Rehired, with an old end date still on record | The old end date is ignored |
| Marked active, but not started yet | Badged "Not started" and counted as joining |
| Manager has an end date | Their reports are flagged before the manager leaves |
| Status missing or not one Remote documents | Badged "Status unknown", flagged, and not counted as current |
| Still onboarding after the start date | Flagged in Data health |
| Missing title or department | Labelled as missing and listed in Data health |
| Archived | Hidden |
| Unreadable record | Skipped and counted, without breaking the chart |

The sandbox has no circular, unknown, archived or external managers among current staff. Every row in both tables has its own browser test, run against a mock API: `e2e/edge-cases.spec.ts` and `e2e/outages.spec.ts`. The 15-minute warning is in `e2e/failures.spec.ts`.

### When Remote fails

| Case | What happens |
|---|---|
| Server error, dropped connection, timeout or cut-off reply | Tried up to 3 times |
| Rate limit | Waits as long as Remote asks, up to 10 seconds, then retries |
| Rejected token or other 4xx | Fails at once, because retrying cannot help |
| One page fails, or the pages never end | The whole load fails, so a partial chart is never shown |
| Unexpected response format | The load fails, and logs contain no response data |
| Any failed load | The last good page, with a warning once its data is 15 minutes old. During a build, the saved copy with a notice. |

## Checked against Remote's own org chart

I compared this chart with the one in Remote's sandbox dashboard on 24 December 2026, matching people by employment ID.

- All 187 people on Remote's chart are here, with the same managers, names, titles and departments.
- This chart shows 30 more: 14 whose employment has ended, and 16 with no manager and no reports. Remote's chart leaves both groups out.
- 11 people report to someone who has left. Remote's chart places them at the top level. This one keeps them under that manager and flags them.

The comparison led to one change: people are now shown by their preferred name, and search finds both names.

## Checked against Remote's MCP server

I compared the MCP server with the REST API on the same day, with read-only access and three runs each.

| | REST bulk endpoint | MCP `list_team_members` | MCP `list_company_employments` |
|---|---|---|---|
| Calls | 6 | 3 | 3 |
| Median time | 2.4 s | 1.1 s | 6.3 s |
| Data received | 1,050 KB | 270 KB | 2,023 KB |
| Missing | Nothing | Department and dates | Preferred name, in the fields requested |

- **Accuracy is the same.** Managers, titles, departments and full names matched for all 217 people.
- **MCP is better at privacy.** Every tool lets the caller choose fields. The bulk endpoint always sends bank and address data.
- **REST fits this app better.** It runs unattended, while MCP acts for a signed-in person with a 15-minute token. Remote's docs also recommend the API for backend automation.
- **An AI agent would need guidance.** The server offered 611 tools. Asking for active employees returned 196, but 143 were working. A few focused tools with this app's status rules would give better answers.

## Deploy to Vercel

1. Import the GitHub repository in Vercel. No build settings need changing.
2. Add `REMOTE_API_TOKEN` as an environment variable for Production, and mark it as sensitive.
3. Deploy, then check that the header says "Updated from Remote" with a recent time.
4. Optionally, test the live site: `BASE_URL=https://remote-org-chart-ruddy.vercel.app npm run test:e2e`. Tests that need the mock API are skipped.

To replace the token, update the variable and redeploy. The API address defaults to the sandbox. Set `REMOTE_API_URL` to change it.

## Assumptions and limits

- The demo is public because it holds sandbox data. Real employee data would need sign-in and role-based access.
- One token means one company. Supporting several would need Remote's OAuth flow, sign-in and a separate cache for each company.
- "Not started" means the provisional start date is in the future.
- Job titles, departments and countries appear as Remote sends them, so they are not translated.
- Nobody is alerted when refreshes fail. Visitors see a warning, but a real deployment needs monitoring.
- With a token for a different sandbox company, a build during an outage would still show the demo company's saved copy.
- Loading stops with an error above 200 pages, which is about 10,000 people.
- "Employment ended" means the lifecycle stage is `offboarded` or the termination date has passed.
- Changes in Remote can take 5 minutes or more to appear. The next step would be webhooks that rebuild the page.
- The whole tree is sent to the browser. That suits hundreds of people, but tens of thousands would need loading by branch.

## Notes on the Remote API

Observed in the sandbox on 24 December 2026:

- The workforce sync guide doesn't mention the bulk endpoint, although it solves the problem the guide warns about.
- The rate limit guide says 300 requests per minute, while response headers showed about 1,000.
- 14 people had the status `active` with the lifecycle stage `offboarded` and a termination date in the past. 11 current people reported to them.
- The bulk endpoint has no way to choose fields. That, or managers on the ordinary list endpoint, would avoid receiving bank and address data.
- 53 more people had the status `active` although their start date was still in the future.

It took me less than 4 hours of active time over two days. See [the one-page spec](docs/SPEC.md) for the rules and [how AI was used](AI_WORKFLOW.md).
