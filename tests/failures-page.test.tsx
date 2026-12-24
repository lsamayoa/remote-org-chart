import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import { OrgExplorer } from "@/components/OrgExplorer";
import { HealthPanel, PersonPanel } from "@/components/SidePanel";
import { buildOrg } from "@/lib/org/build-org";
import type { Person } from "@/lib/org/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const ana: Person = { id: "1", name: "Ana", fullName: null, title: null, department: null, country: null, lifecycle: "active", startOverdue: false, manager: { kind: "internal", id: "ghost" } };
const model = (...people: Person[]) => buildOrg({ company: "Acme", people });
const noop = () => {};
const page = (people: Person[], source: "live" | "snapshot" = "live", skipped = 0) =>
  renderToStaticMarkup(<OrgExplorer model={model(...people)} skipped={skipped} fetchedAt="2026-06-15T10:00:00Z" source={source} />);

describe("what people see when something is wrong", () => {
  it("labels the saved copy, without guessing why live data is missing", () => {
    const html = page([ana], "snapshot");
    expect(html).toContain("saved copy");
    expect(html).toContain("Saved copy from 15 Jun 2026");
    expect(html).not.toContain("Updated from Remote");
    expect(html).not.toContain("be reached");
  });

  it("shows no warning for live data", () => {
    expect(page([ana])).toContain("Updated from Remote");
    expect(page([ana])).not.toContain("saved copy");
  });

  it("explains an empty company", () => {
    expect(page([])).toContain("no current employees");
  });

  it("counts unreadable records and says they were left out", () => {
    expect(page([], "live", 2)).toMatch(/Data health<span[^>]*>2</);
    const panel = (skipped: number) => renderToStaticMarkup(<HealthPanel model={model()} skipped={skipped} onSelect={noop} onClose={noop} />);
    expect(panel(1)).toContain("1 record was unreadable");
    expect(panel(2)).toContain("2 records were unreadable");
    expect(panel(0)).toContain("No problems found");
  });

  it("names missing details and an unresolved manager", () => {
    const html = renderToStaticMarkup(<PersonPanel model={model(ana)} id="1" onSelect={noop} onClose={noop} />);
    expect(html.match(/Not provided/g)).toHaveLength(3);
    expect(html).toContain("Manager not found");
    expect(html).toContain("Needs attention");
  });

  it("offers a retry without showing the technical error", () => {
    const html = renderToStaticMarkup(<ErrorPage error={new Error("secret detail")} reset={noop} />);
    expect(html).toContain("Try again");
    expect(html).not.toContain("secret detail");
  });
});
