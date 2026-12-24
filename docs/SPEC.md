# Build spec

**Goal:** a public org chart for a Remote customer, showing who reports to whom and where the underlying data needs fixing.

## Decisions

| Area | Decision | Reason |
|---|---|---|
| Source | `GET /v1/employments/bulk` | The list endpoint has no manager. Calling the detail endpoint per person is the pattern Remote's sync guide warns against. |
| Company name | `GET /v1/identity/current` | Available to the customer token. |
| Privacy | Raw records are reduced to chart fields on the server | Bulk records include bank, address and contract data. |
| Caching | The finished page is cached for 5 minutes | Visitors cannot drive API traffic. Raw records are never cached. |
| Outage | Last good page. A build during an outage uses a labelled saved copy. | Sandbox access may expire before review. |
| Chart | One top-down, expandable tree with a small custom layout | Reporting lines are the main question the chart answers. |
| Storage | None | One company fits comfortably in memory. |

## Placement rules

| Record | Placement |
|---|---|
| No manager | Directly under the company |
| Manager named but not in Remote | Under a card for that external manager |
| Reporting loop, unknown manager ID or archived manager | Under "Needs attention" |
| Onboarding or leaving | Normal position, with a badge |
| Status `active` but not started | Normal position, with a badge |
| Manager with an end date | Normal position, and their reports are flagged |
| Status `active` but already offboarded | Normal position, with a badge, and flagged with their reports |
| Archived | Hidden |
| Malformed record | Skipped and counted in data health |

## Out of scope

Editing, sign-in, multiple companies, webhooks and an in-app AI assistant.
