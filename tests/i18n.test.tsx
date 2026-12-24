import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import { OrgExplorer } from "@/components/OrgExplorer";
import { HealthPanel, PersonPanel } from "@/components/SidePanel";
import { buildOrg } from "@/lib/org/build-org";
import type { Person } from "@/lib/org/types";
import en from "../messages/en.json";
import { person, text, under } from "./domain/people";
import { render } from "./render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

// React Flow writes its own English until the page is live, so the chart is checked in the browser tests.
vi.mock("@/components/OrgCanvas", () => ({ OrgCanvas: () => null }));

/** A pretend language that puts «» around every message. */
const mark = <T,>(value: T): T =>
  (typeof value === "string" ? `«${value}»` : Object.fromEntries(Object.entries(value as object).map(([key, v]) => [key, mark(v)]))) as T;

describe("text on screen", () => {
  const noop = () => {};
  // Everything from Remote is written as data-…, so any other unmarked words were typed into a component.
  const data = { title: "data-title", department: "data-department" };
  const build = (...people: Person[]) => buildOrg({ company: "data-company", people }, { ...mark(text), locale: "en-GB" });
  const org = build(person("data-lead", undefined, { ...data, fullName: "data-full" }), person("data-dev", under("data-lead"), { title: null, department: null, lifecycle: "leaving" }), person("data-lost", under("data-ghost"), data));

  it.each([
    ["the page", <OrgExplorer key="1" model={org} skipped={1} fetchedAt="2026-06-15T10:00:00Z" source="snapshot" />],
    ["an empty company", <OrgExplorer key="2" model={build()} skipped={0} fetchedAt="2026-06-15T10:00:00Z" source="live" />],
    ["a manager", <PersonPanel key="3" model={org} id="data-lead" onSelect={noop} onClose={noop} />],
    ["someone with details missing", <PersonPanel key="4" model={org} id="data-dev" onSelect={noop} onClose={noop} />],
    ["the data health list", <HealthPanel key="5" model={org} skipped={2} onSelect={noop} onClose={noop} />],
    ["the error page", <ErrorPage key="6" error={new Error("x")} reset={noop} />],
  ])("all comes from the message file on %s", (_, view) => {
    const html = render(view, mark(en));
    const attributes = [...html.matchAll(/(?:aria-label|placeholder|title)="([^"]*)"/g)].map((match) => match[1]);
    const shown = [...html.replace(/<[^>]*>/g, "\n").split("\n"), ...attributes];
    let rest = shown.join("\n");
    // Messages can sit inside other messages, so this removes them from the inside out.
    while (/«[^«»]*»/.test(rest)) rest = rest.replace(/«[^«»]*»/g, "");
    expect(rest.replace(/data-\w+/g, "").match(/\p{L}{2,}/gu) ?? []).toEqual([]);
    expect(shown.join("")).toContain("«");
  });
});

describe("messages with numbers", () => {
  const t = createTranslator({ locale: "en-GB", messages: en });

  it("uses the right plural, and writes large numbers with a separator", () => {
    expect([0, 1, 1234].map((count) => t("chart.company", { count }))).toEqual(["0 people on this chart", "1 person on this chart", "1,234 people on this chart"]);
  });

  it("leaves out counts that are zero", () => {
    expect(t("header.summary", { current: 1, joining: 0, left: 0, unknown: 0 })).toBe("1 current person");
    expect(t("header.summary", { current: 143, joining: 60, left: 14, unknown: 2 })).toBe("143 current people, 60 joining, 14 left, 2 with unknown status");
  });
});
