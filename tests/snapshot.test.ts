import { expect, it } from "vitest";
import snapshot from "@/data/snapshot.json";

it("ships a saved copy with chart fields and visible people only", () => {
  const allowed = ["country", "department", "fullName", "id", "lifecycle", "manager", "name", "startOverdue", "title"];
  for (const p of snapshot.people) expect(Object.keys(p).sort()).toEqual(allowed);
  expect(JSON.stringify(snapshot)).not.toContain("@");
  expect(snapshot.people.filter((p) => p.lifecycle === "archived")).toEqual([]);
});
