import type { OrgModel, OrgNode } from "./types";

/** Ignores case and accents, so "Lucia" also finds "Lucía". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Finds people whose preferred name, full name and title together contain every word typed, in any order. */
export function searchPeople(model: OrgModel, query: string): OrgNode[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return Object.values(model.nodes).filter(({ label, person }) => {
    const haystack = person && fold(`${label} ${person.fullName ?? ""} ${person.title ?? ""}`);
    return haystack && words.every((word) => haystack.includes(word));
  });
}
