# How AI was used

I built this with Claude Code. It did the research, wrote the code, tests and docs, and ran the checks. I set the goal and deadline, chose from the options it proposed, controlled all credentials, and own the result.

## Process

1. **Challenge the brief.** Claude read the challenge and Remote's current docs, then listed the open decisions with a recommendation for each. I settled them before any code was written.
2. **Test the riskiest assumption.** The design depended on the bulk endpoint, so read-only sandbox calls came first.
3. **Write a short spec.** It set the scope and edge-case rules before the build. [docs/SPEC.md](docs/SPEC.md) now describes the finished app.
4. **Build from the data outwards.** API client and org rules with tests, then the interface.
5. **Check the real thing.** Live data, desktop and mobile browsers, and a build with a rejected token.
6. **Simplify once it works.** With the tests in place, I had the components and org rules simplified, and the results compared with the version before.

## What testing changed

| Expected | Found | Result |
|---|---|---|
| Bulk response nests records under `employments` | `data` is a plain list | Fixed the parser before building on it |
| `active` means currently employed | 14 active people had already left | New badge and the top data health check |
| `active` means already working | 53 active people start in January | New badge and separate counts |
| 13 people report to someone who left | 2 of those 13 had left too | Corrected the rule and the figure to 11 |
| An end date in the past means someone left | A rehire can still have an old one | An end date before the start date is ignored |
| Passing tests meant failures were covered | Removing the saved-copy fallback broke no test | Added failure tests, then broke the code on purpose to check them |
| Simpler components would look the same | Screenshots of both versions differed | The old version had two small faults: a filtered department could sit off-centre, and the selected card's border had the wrong colour. The new one fixes both. |
| The tests covered the simplified rules | One of 20 deliberate breaks went unnoticed | Added the missing test |
| Keyboard users can reach every card | Only cards in view are drawn | Written down in the spec as a limitation. Search and the panels reach everyone else. |
| A standard tree layout would be readable | Large teams became very wide rows | Small custom layout, one dependency fewer |

## What I changed after using it

- **Department filter.** Claude's version also kept every manager above the matching people, so Legal showed 7 outsiders for 6 people. I found that confusing, and it now shows only the department.
- **Hiding people who left.** I asked for a way to hide and show them. A browser test found that the person you had chosen could slide out of view, so the chart now follows them.
- **Animated transitions.** In the first version, every card jumped to a new place when a team opened or closed. I found it really difficult to follow and asked for animation. Teams now grow out of their manager, and the card you click stays where it is.
- **Tests for every promise.** I asked for unit tests of all domain logic in their own folder, and a browser test for every edge case in the README. Claude then broke the rules on purpose to check that the tests noticed.
- **Simpler code.** I asked for the components and then the org rules to be simplified. Each file now has one main job, and each data problem is one rule on one line. Claude compared the old and new org rules on the sandbox company and 4,000 random ones with messy data. The tree, employment states and problems were identical. With a department filter, the same people have the same managers, but some cards appear in a different order.
- **Ready for other languages.** I asked for localization best practices. Claude first wrote its own small helper. I chose next-intl instead, with one message file and a simple `t("…")` function.
- **A spec of the finished app.** I had the build spec rewritten from the code. The first version had 64 user stories, far too long for this challenge, so it is now one page.
- **Comparison with Remote.** I had the result checked against the org chart in Remote's dashboard. Reporting lines matched, and preferred names were added.
- **Independent review.** I had a separate AI agent review the work as a staff engineer. It found that search missed accented names and that outage handling had no tests. Both are fixed. A second review found that the cache could mix up two companies after a token change, and that the README quoted Remote's sync guide selectively. Both are corrected. While testing those fixes with expired data, Claude found that two stacked caches kept old data up for an extra 5 minutes, although every automated test passed. Removing one fixed that and the company mix-up.
- **A last review with fresh eyes.** A new agent saw only the brief, the repo and the live app. Claude reproduced its main findings before I approved the fixes:
  - Typing "liam" and pressing Enter opened Sophia Williams. Names that start with the search now come first.
  - A missing or unfamiliar status was quietly shown as Onboarding. It is now flagged as unknown, using the list of statuses in Remote's docs.
  - The company card and the header seemed to show two different headcounts, and one warning said "active" about people who were offboarding. Both are reworded.
- **Automatic checks.** I asked for checks on GitHub. Every push now runs the types, tests, build and security scans. The first code scan found an unsafe lookup in the mock API used by the tests, which is fixed.

## Considered and left out

- **An AI assistant in the app.** It adds cost, delay and failure modes to a question the chart already answers.
- **One API call per employee.** Remote's own guide warns against it.
- **Remote's MCP server at runtime.** Its docs recommend the REST API for backend integrations. I later had it compared with the REST API, and the results in the README support that choice.

## Safeguards

- The token was never pasted into the AI chat. It stayed in a file that Git ignores.
- Sandbox calls were read-only.
- The build output was searched for the token, email addresses and sensitive fields.
