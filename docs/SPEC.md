# Spec

**Goal:** a public org chart for a company on Remote. It shows who reports to whom and where the data needs fixing. This describes the app as it works today.

## What visitors can do

- **Explore:** open and close teams, pan, zoom, and fit the chart to the screen. The card you click stays in place.
- **Search:** find people by preferred name, full name or title, ignoring accents. Names that start with the search come first.
- **Filter:** show one department, or hide people who left. Nobody else disappears, and cards still name the real manager.
- **Inspect:** see someone's details, problems, reporting line and direct reports.
- **Fix:** see every data problem in Data health, most urgent first, with a suggested action.

Everyone who is not archived appears exactly once, however broken their manager link is.

## Employment state

The first matching rule applies, using the UTC date.

| State | Rule |
|---|---|
| Archived (hidden) | Status is archived or deleted |
| Employment ended | Active or offboarding, and the lifecycle stage is offboarded or the end date has passed |
| Not started | Active or offboarding, with a start date in the future |
| Leaving | Offboarding, or active with an end date |
| Active | Any other active record |
| Onboarding | A status Remote documents for the time before active |
| Status unknown | A missing or unfamiliar status |

An end date before the start date is ignored, because it is left over from earlier employment.

## Placement

| Manager | Placement |
|---|---|
| None | Directly under the company |
| Not in Remote | Under a card for that manager |
| Reporting loop, unknown ID or archived | Under "Needs attention" |
| Anyone else, including someone who has left | Under that manager |

Hiding people who left moves their reports directly under the company.

## Decisions

| Area | Decision | Reason |
|---|---|---|
| Source | Bulk employments endpoint | The ordinary list has no managers, and one call per person does not scale. |
| Privacy | Records are reduced on the server | They include bank, address and contract data. |
| Freshness | The finished page is cached for 5 minutes | Visitors cannot cause API traffic. |
| Outage | Last good page, with a warning after 15 minutes. A build uses a labelled saved copy. | The chart stays useful, and never passes old data off as new. |
| Partial data | If one page of records fails, the whole load fails | A partial chart would look complete. |
| Drawing | Only cards in view are drawn | Large charts stay fast. Keyboard and screen reader users reach everyone else through search and the panels. |
| Storage | None | One company fits in memory. |

## Testing

Browser tests against a mock Remote API cover every edge case and outage in the README. Unit tests cover the rules with many combinations.

## Out of scope

Editing, sign-in and roles, several companies, webhooks, alerts, an in-app AI assistant, and a language picker.
