# Org chart: final spec

**Status:** implemented. This describes the app as it works today.

## Problem Statement

A company that employs people through Remote wants to see who reports to whom. The ordinary employee list in Remote's API does not include managers, so the answer has to be pieced together from a larger set of records.

Those records are also imperfect. People report to managers who have left, some are marked active before their first day or after their last, and details are missing. A chart that trusts the data blindly either hides people or quietly shows something wrong.

## Solution

A web page that shows the whole company as one top-down chart, using live data from Remote. Visitors can open teams, search, filter by department, and choose anyone to see their details and reporting line.

Every person who is not archived appears exactly once, however broken their manager link is. A **Data health** list names each problem, the people affected, and what to do about it.

The page stays available when Remote does not, and says when its data is old or a saved copy.

## Terms

| Term | Meaning |
|---|---|
| Person | Someone with an employment record in Remote |
| Manager | The person someone reports to, as recorded in Remote |
| External manager | A manager Remote knows by name or email, but who has no employment record |
| Team | Everyone below a person, at any depth |
| Direct reports | The people whose manager is that person |
| Reporting line | The managers from the top of the company down to a person |
| Reporting loop | People who manage each other, so no one is at the top |
| Employment state | Where someone is in their employment, worked out from several Remote fields |
| Needs attention | A card that holds people whose manager cannot be resolved |
| Data health | The list of problems found in the records |
| Saved copy | A reduced copy of the demo company, kept with the app for builds during an outage |

## User Stories

### See the company

1. As a visitor, I want to open the chart without signing in, so that I can look at the demo straight away.
2. As a visitor, I want to see the company name, so that I know whose chart this is.
3. As a visitor, I want to see how many people are current, joining and left, so that I understand the size of the company.
4. As a visitor, I want to see when the data was last updated, so that I know how far to trust it.
5. As a visitor, I want the chart to open at the top with readable cards and the largest team open, so that I have a clear place to start.
6. As a visitor, I want each card to show name, title, department and manager, so that I can understand a person at a glance.
7. As a visitor, I want a badge on anyone who is not simply active, so that I notice people who are joining, leaving or gone.
8. As a visitor, I want people shown by the name they go by, so that I recognise them.
9. As a visitor, I want the largest teams first and then names in alphabetical order, so that the order makes sense and stays the same between visits.

### Explore teams

10. As a visitor, I want to open and close a team, so that I can focus on one part of the company.
11. As a visitor, I want to see how many people are in a team before I open it, so that I know what to expect.
12. As a visitor, I want the card I click to stay where it is, so that I do not lose my place.
13. As a visitor, I want teams to grow out of their manager and fold back in, so that I can follow what changed.
14. As a visitor, I want large teams arranged in a compact grid, so that I do not have to scroll along one very wide row.
15. As a visitor, I want to pan, zoom and fit the chart to the screen, so that I can move between detail and overview.

### Find people

16. As a visitor, I want to search by name or title, so that I can find someone without opening teams.
17. As a visitor, I want search to ignore capitals and accents, so that I can type names the easy way.
18. As a visitor, I want to search by preferred name or full name, so that I find people whichever one I know.
19. As a visitor, I want to type several words in any order, so that I can combine a name and a title.
20. As a visitor, I want to know how many results there are and when only some are shown, so that I can narrow my search.
21. As a visitor, I want a clear message when nothing matches, so that I know the search worked.
22. As a visitor, I want to press Enter to choose the first result and Escape to clear the search, so that I can work quickly.
23. As a visitor, I want choosing a result to open the teams above that person and centre their card, so that I see where they sit.

### Filter by department

24. As a visitor, I want to show one department, so that I see only the people in it.
25. As a visitor, I want people whose manager works elsewhere to stay visible and still name that manager, so that the filter does not hide or misreport anyone.
26. As a visitor, I want to filter by "No department", so that I can find people who have none.
27. As a visitor, I want the filter to clear when I choose someone outside it, so that I always see the person I chose.

### Hide people who left

28. As a visitor, I want to hide and show people who left, so that I can focus on who is here now.
29. As a visitor, I want the people who reported to them to stay on the chart and still name that manager, so that hiding someone does not hide or misreport their team.
30. As a visitor, I want choosing someone who left to show them again, so that I always see the person I chose.

### Look at a person

31. As a visitor, I want to see someone's full name, title, department, country and employment state, so that I know who they are.
32. As a visitor, I want missing details labelled, so that I can tell a gap from a mistake in the app.
33. As a visitor, I want to see someone's full reporting line, so that I know who they answer to.
34. As a visitor, I want to see their direct reports, so that I know who they manage.
35. As a visitor, I want to choose anyone in those lists, so that I can move through the company.
36. As a visitor, I want to see any problems with this person's record, so that I do not misread the chart.

### Fix the data

37. As an HR administrator, I want one list of data problems with a total, so that I know how much needs fixing.
38. As an HR administrator, I want problems grouped by kind with the most urgent first, so that I know where to start.
39. As an HR administrator, I want each kind of problem explained with a suggested action, so that I know what to do.
40. As an HR administrator, I want to choose a person in the list and see them in the chart, so that I have the context to fix the record.
41. As an HR administrator, I want to see who reports to someone who has left, so that I can assign a new manager.
42. As an HR administrator, I want to be warned when a manager has an end date, so that I can plan who takes over.
43. As an HR administrator, I want people in a reporting loop or with an unknown or archived manager kept visible, so that nobody disappears.
44. As an HR administrator, I want to see who has left but is still marked active, so that I can correct their status.
45. As an HR administrator, I want to see who is still onboarding after their start date, so that I can finish it or correct the date.
46. As an HR administrator, I want to see who has no manager, title or department, so that I can complete their record.
47. As an HR administrator, I want to know how many records could not be read, so that I know the chart is missing someone.
48. As an HR administrator, I want to be told when there are no problems, so that I know the check ran.

### Trust the page

49. As a visitor, I want the page to keep working while Remote is unavailable, so that I can still look someone up.
50. As a visitor, I want a warning when the data is old, so that I do not rely on it by mistake.
51. As a visitor, I want a saved copy to be clearly labelled, so that I do not take it for live data.
52. As a visitor, I want an open page to pick up new data once a warning would be due, so that I do not have to reload it.
53. As a visitor, I want a clear message when a company has no current employees, so that I do not think the page is broken.
54. As a visitor, I want a simple error page with a way to try again, so that I am not stuck.

### Use it my way

55. As a keyboard user, I want to use the cards on screen, search, the filter and the panels without a mouse, so that I can reach anyone.
56. As a keyboard user, I want focus to move into a panel when it opens and back when it closes, so that I keep my place.
57. As a screen reader user, I want controls, panels and notices to have proper names, so that I can follow the page.
58. As someone sensitive to motion, I want animation turned off when my device asks for that, so that the page is comfortable to use.
59. As a phone user, I want the details panel to leave part of the chart visible, so that I can still see the person I chose.

### Privacy and operation

60. As an employee, I want my bank, address and contract data to stay on the server, so that the chart does not expose it.
61. As an employee, I want an external manager's email kept out of the page, so that contact details are not leaked.
62. As an employee, I want the page kept out of search engines, so that my details are not found through them.
63. As a developer, I want the API token to stay on the server, so that visitors cannot use it.
64. As a developer, I want page views not to cause API calls, so that traffic cannot use up the rate limit.
65. As a developer, I want failures logged without tokens or response data, so that the logs are safe to read.
66. As a developer, I want to run the app with one token and no database, so that setup takes minutes.
67. As a translator, I want all the app's text in one message file, so that I can translate it without touching the code.

## Implementation Decisions

### Data source

- The app uses Remote's REST API: the identity endpoint for the company name and the bulk employments endpoint for people. The ordinary list has no managers, and fetching people one by one is the pattern Remote's sync guide warns against.
- All pages of the bulk endpoint are read before anything is shown. If one page fails, the whole load fails, because a partial chart would look complete. Loading also fails if the pages repeat or do not end after about 200.
- MCP was tested against the same company and gave the same results. REST was kept because the app runs unattended.

### Privacy

- Records are reduced on the server, and only these fields continue: ID, preferred and full name, title, department, country, employment state, whether the start date is overdue, and the manager link.
- The manager link holds an ID, or a neutral key and name for an external manager. It never holds an email.
- Raw records are never cached. The token is only read on the server.

### Reading imperfect records

- Only the ID is required. A record without one is skipped and counted.
- Blank text and values of the wrong type count as missing.
- The preferred name is shown when there is one. The full name is added only when it differs.

### Employment state

Rules apply from top to bottom, using the current UTC date.

| State | Rule | Shown as |
|---|---|---|
| Archived | Status is archived or deleted | Hidden |
| Offboarded | Status is active or offboarding, and either the lifecycle stage is offboarded or the end date has passed | Employment ended |
| Upcoming | Status is active or offboarding, and the start date is in the future | Not started |
| Leaving | Status is offboarding, or active with an end date | Leaving |
| Active | Any other active record | No badge |
| Onboarding | Every other status | Onboarding |

- An end date earlier than the start date is ignored, because it is left over from earlier employment.
- "Joining" counts upcoming and onboarding people, and "left" counts offboarded people. Everyone else counts as current, including people who are leaving.

### Placement

| Record | Placement |
|---|---|
| No manager | Directly under the company |
| External manager | Under a card for that manager |
| Reporting loop, unknown manager or archived manager | Under "Needs attention" |
| Any other manager, including one who has left | Under that manager |

- People who report to someone in a loop stay under that person. Only the loop's own members move.
- The "Needs attention" and external manager cards exist only when someone needs them.

### Data health

Problems appear in this order:

1. Reporting to someone who has left
2. Manager is leaving
3. Circular reporting line
4. Manager not found
5. Manager is archived
6. Left, but still marked active
7. Start date passed, still onboarding
8. No manager assigned
9. No department
10. No job title

- Someone who has left is not listed for having a manager who has left or is leaving, because they do not need a new one.
- The total counts problems, not people, and includes unreadable records. One person can have several problems.

### Freshness and outages

- The finished page is cached and rebuilt at most every 5 minutes, when someone visits. The first visitor after a quiet spell sees the previous page while the new one is made.
- There is only one cache. A second one inside it kept data old for longer than intended.
- Each API call has a 15 second timeout and up to 3 attempts. Rate limits, server errors and connection problems are retried. Rejected tokens and other client errors are not.
- After a rate limit the app waits as long as Remote asks, up to 10 seconds.
- On a running site, a failed rebuild leaves the last good page in place.
- During a build, or in development, a failed load uses the saved copy with a notice. This only happens with the sandbox address, so demo data never stands in for another environment.
- When data is over 15 minutes old, the page asks for a newer version twice before it shows a warning. It then keeps asking every minute, and the warning goes away once new data arrives.

### Chart and interaction

- Panning, zooming and drawing come from a library. The layout is custom: open branches sit side by side, and people with nobody shown below them stack in a grid.
- A department filter shows only that department. The top card then stands for the department, and teams cannot be opened or closed.
- People who left are shown by default, because some of them still have a team in Remote. Hiding them moves their reports directly under the company and leaves them out of the team counts. Search, details and Data health still include them.
- Only one panel is open at a time.
- Transitions take about a third of a second. A click during one continues from what is on screen.
- Search shows up to 8 results.
- Only cards in view are drawn, to keep large charts fast. Keyboard and screen reader users reach everyone else through search and the panels.

### Structure

- The rules for employment state, placement, problems, search, layout and transitions are plain functions, separate from the API client and the interface. They receive the few words they need, so they contain no English text.
- All app text is in one message file, read through next-intl. An unknown message key is a type error. Dates are shown in UTC.
- There is no database. One company fits in memory.

## Testing Decisions

A good test checks what a visitor or caller can observe, not how the code is arranged. It should fail when a rule is broken, which was checked by breaking rules on purpose.

| Seam | What it covers |
|---|---|
| The page in a browser, against a mock Remote API | The main seam: every edge case and outage in the README, plus exploring, search, filters, keyboard use and old data |
| The domain functions | Combinations that would be slow to test in a browser: employment state, placement, problems, search, layout and transitions |
| The API client, with fake responses | Pagination, retries, limits and safe errors |
| Rendered components | Notices, missing details, and text that is not in the message file |

- The mock API can return specific records and specific failures, so rare cases do not depend on the sandbox.
- The saved copy is tested to confirm it holds no private fields.
- A small set of browser tests also runs against the deployed site.
- New features should be tested in the browser first. Domain tests are added when a rule has many combinations.

## Out of Scope

- Editing data in Remote
- Sign-in, roles and permissions
- More than one company
- Webhooks
- An in-app AI assistant
- A language picker, translations, and mirroring the chart for right-to-left languages
- Alerts when refreshes fail
- Loading very large companies branch by branch

## Further Notes

- **Real employee data needs access control.** The demo is public only because it uses sandbox data.
- **Next steps for production:** sign-in with role-based access, webhooks that trigger a rebuild, and monitoring for failed refreshes.
- **Saved copy:** it holds the demo company. With a token for a different sandbox company, a build during an outage would still show the demo company, labelled as a saved copy.
- **Some rules exist because of real sandbox data.** For example, 14 people were marked active although their employment had ended, and 11 current people reported to them.
- The README covers setup, deployment and the comparison with Remote's own chart.
