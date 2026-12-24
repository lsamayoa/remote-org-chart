import type { OrgModel, OrgNode } from "./types";

/** Ignores case and accents, so "Lucia" also finds "Lucía". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** 0 when the name starts with the search, 1 when every word typed starts a word of the name, and 2 for any other match. */
function rank(names: string[], words: string[]): number {
  if (names.some((name) => name.startsWith(words.join(" ")))) return 0;
  return names.some((name) => words.every((word) => ` ${name}`.includes(` ${word}`))) ? 1 : 2;
}

/** Finds people whose preferred name, full name and title together contain every word typed, in any order. Best matches first. */
export function searchPeople(model: OrgModel, query: string): OrgNode[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return Object.values(model.nodes)
    .flatMap((node) => {
      if (!node.person) return [];
      const names = [node.label, node.person.fullName ?? ""].map(fold);
      const haystack = `${names.join(" ")} ${fold(node.person.title ?? "")}`;
      return words.every((word) => haystack.includes(word)) ? [{ node, rank: rank(names, words) }] : [];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ node }) => node);
}
