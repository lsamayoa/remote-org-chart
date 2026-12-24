import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import { OrgExplorer } from "@/components/OrgExplorer";
import { HealthPanel, PersonPanel } from "@/components/SidePanel";
import { en } from "@/i18n/en";
import { formatters } from "@/i18n/format";
import { build, person, under } from "./domain/people";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

// React Flow writes its own English until the page is live, so the chart is checked in the browser tests.
vi.mock("@/components/OrgCanvas", () => ({ OrgCanvas: () => null }));

// Replaces English with a pretend language that puts «» around every message.
vi.mock("@/i18n", async () => {
  const { en } = await vi.importActual<typeof import("@/i18n/en")>("@/i18n/en");
  const mark = (value: unknown): unknown =>
    typeof value === "string" ? `«${value}»`
    : typeof value === "function" ? (...args: unknown[]) => mark(value(...args))
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, v]) => [key, mark(v)]))
    : value;
  return { t: { ...(mark({ ...en, format: null }) as object), format: en.format } };
});

describe("text on screen", () => {
  const noop = () => {};
  // Everything from Remote is written as data-…, so any other unmarked words were typed into a component.
  const data = { title: "data-title", department: "data-department" };
  const org = build(person("data-lead", undefined, { ...data, fullName: "data-full" }), person("data-dev", under("data-lead"), { title: null, department: null, lifecycle: "leaving" }), person("data-lost", under("data-ghost"), data));
  org.nodes[org.rootId].label = "data-company";

  it.each([
    ["the page", <OrgExplorer key="1" model={org} skipped={1} fetchedAt="2026-06-15T10:00:00Z" source="snapshot" />],
    ["an empty company", <OrgExplorer key="2" model={build()} skipped={0} fetchedAt="2026-06-15T10:00:00Z" source="live" />],
    ["a manager", <PersonPanel key="3" model={org} id="data-lead" onSelect={noop} onClose={noop} />],
    ["someone with details missing", <PersonPanel key="4" model={org} id="data-dev" onSelect={noop} onClose={noop} />],
    ["the data health list", <HealthPanel key="5" model={org} skipped={2} onSelect={noop} onClose={noop} />],
    ["the error page", <ErrorPage key="6" error={new Error("x")} reset={noop} />],
  ])("all comes from the message file on %s", (_, view) => {
    const html = renderToStaticMarkup(view);
    const attributes = [...html.matchAll(/(?:aria-label|placeholder|title)="([^"]*)"/g)].map((match) => match[1]);
    const shown = [...html.replace(/<[^>]*>/g, "\n").split("\n"), ...attributes];
    let rest = shown.join("\n");
    // Messages can sit inside other messages, so this removes them from the inside out.
    while (/«[^«»]*»/.test(rest)) rest = rest.replace(/«[^«»]*»/g, "");
    expect(rest.replace(/data-\w+|Acme/g, "").match(/\p{L}{2,}/gu) ?? []).toEqual([]);
    expect(shown.join("")).toContain("«");
  });
});

describe("language rules", () => {
  it("picks the plural form each language needs", () => {
    const polish = formatters("pl");
    const forms = { one: "# osoba", few: "# osoby", many: "# osób", other: "# osoby" };
    expect([1, 3, 5].map((count) => polish.plural(count, forms))).toEqual(["1 osoba", "3 osoby", "5 osób"]);
    expect([0, 1, 2].map(en.people)).toEqual(["0 people", "1 person", "2 people"]);
  });

  it("writes large numbers the local way", () => {
    expect(en.people(1234)).toBe("1,234 people");
    expect(formatters("de").number(1234)).toBe("1.234");
  });

  it("sorts accented names where readers expect them", () => {
    expect(["Zoe", "Émile", "Eva", "Ana"].sort(en.format.compareNames)).toEqual(["Ana", "Émile", "Eva", "Zoe"]);
    expect(["Zorn", "Ärlig"].sort(formatters("sv").compareNames)).toEqual(["Zorn", "Ärlig"]);
  });

  it("leaves out counts that are zero", () => {
    expect(en.header.summary(1, 0, 0)).toBe("1 current person");
    expect(en.header.summary(143, 60, 14)).toBe("143 current people, 60 joining, 14 left");
  });
});
