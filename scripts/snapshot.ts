/** Saves the reduced org data as the fallback used when Remote cannot be reached. */
import { writeFileSync } from "node:fs";
import { fetchOrgData } from "../src/lib/remote/client";

const live = await fetchOrgData();
// The chart never shows archived people, so they are not saved either.
const data = { ...live, people: live.people.filter((person) => person.lifecycle !== "archived") };
writeFileSync(new URL("../src/data/snapshot.json", import.meta.url), JSON.stringify(data, null, 1) + "\n");
console.log(`Saved ${data.people.length} people from ${data.company}`);
