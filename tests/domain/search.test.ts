import { describe, expect, it } from "vitest";
import { searchPeople } from "@/lib/org/search";
import { build, outside, person } from "./people";

const org = build(
  person("lucia", undefined, { name: "Lucía Gómez", title: "Sales Lead" }),
  person("jen", undefined, { name: "Jen Miller", fullName: "Jennifer Miller", title: "Recruiter" }),
  person("untitled", outside("Pat Outside"), { name: "Bo Miller", title: null }),
);
const found = (query: string) => searchPeople(org, query).map((node) => node.id);

describe("the order of results", () => {
  const people = build(
    person("sophia", undefined, { name: "Sophia Williams" }),
    person("marketer", undefined, { name: "Alex Morgan", title: "Marketing Manager" }),
    person("mason", undefined, { name: "Mason Liam" }),
    person("liam", undefined, { name: "Liam Brown" }),
    person("nick", undefined, { name: "Bo Ek", fullName: "Marcus Ek" }),
  );
  it.each([
    ["puts a first name before a last name, and both before part of a word", "liam", ["liam", "mason", "sophia"]],
    ["puts a name, also a full one, before a job title", "mar", ["nick", "marketer"]],
    ["finds a name typed last name first", "brown li", ["liam"]],
  ])("%s", (_, query, expected) => expect(searchPeople(people, query).map((node) => node.id)).toEqual(expected));
});

describe("searchPeople", () => {
  it.each([
    ["ignores accents and case", "LUCIA gomez", ["lucia"]],
    ["accepts accents in the search", "lucía", ["lucia"]],
    ["finds the full name as well as the preferred one", "jennifer", ["jen"]],
    ["finds a job title", "recruiter", ["jen"]],
    ["matches part of a word", "mil", ["jen", "untitled"]],
    ["accepts words in any order, across name and title", "lead lucia", ["lucia"]],
    ["needs every word to match", "jen lead", []],
    ["returns nobody for an empty search", "   ", []],
    ["leaves out the company", "acme", []],
    ["leaves out managers outside Remote", "outside", []],
    ["does not match a missing title", "null", []],
  ])("%s", (_, query, expected) => expect(found(query)).toEqual(expected));
});
