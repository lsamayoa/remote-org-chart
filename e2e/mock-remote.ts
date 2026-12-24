/**
 * A stand-in for Remote's API, used only by the browser tests. It serves a small company with every
 * kind of bad data. `GET /mock?fault=...` chooses how it fails, and `GET /mock` lists the calls since then.
 */
import { createServer, type ServerResponse } from "node:http";

const active = { status: "active", employment_lifecycle_stage: "onboarded", department: "Engineering", job_title: "Engineer" };
const under = (manager_employment_id: string) => ({ manager_employment_id });

const pages = [
  [
    { id: "ceo", full_name: "Ines Okafor", ...active, job_title: "Chief Executive", department: "Leadership" },
    { id: "lead", full_name: "Tomás Vidal", ...active, ...under("ceo") },
    { id: "dev1", full_name: "Priya Nair", ...active, ...under("lead") },
    { id: "dev2", full_name: "Jonas Weber", ...active, ...under("lead") },
    { id: "ops", full_name: "Bea Lindqvist", ...active, ...under("ceo"), department: "Operations" },
    { id: "ops1", full_name: "Kofi Mensah", personal_details: { full_preferred_name: "KB Mensah" }, ...active, ...under("ops"), department: "Operations" },
    { id: "ops2", ...active, ...under("ops"), job_title: null, department: null },
    { full_name: "Record without an ID" },
    { id: "rehired", full_name: "Nadia Petrov", ...active, ...under("ceo"), provisional_start_date: "2024-01-01", termination_date: "2020-01-01" },
    { id: "future", full_name: "Sam Future", ...active, ...under("ceo"), provisional_start_date: "2099-01-01" },
  ],
  [
    { id: "loop1", full_name: "Aiko Mori", ...active, ...under("loop2") },
    { id: "loop2", full_name: "Rui Costa", ...active, ...under("loop1") },
    { id: "lost", full_name: "Hana Novak", ...active, ...under("nobody") },
    { id: "old", full_name: "Archived Person", ...active, status: "archived" },
    { id: "orphan", full_name: "Leo Martin", ...active, ...under("old") },
    { id: "gone", full_name: "Mia Rossi", ...active, employment_lifecycle_stage: "offboarded", termination_date: "2020-01-01" },
    { id: "left", full_name: "Omar Haddad", ...active, ...under("gone") },
    { id: "outside", full_name: "Zoe Clark", ...active, manager: "Pat Outside", manager_email: "pat@example.com" },
    { id: "leaving", full_name: "Lena Fischer", ...active, ...under("ceo"), termination_date: "2099-12-31" },
    { id: "report", full_name: "Ivo Horvat", ...active, ...under("leaving") },
    { id: "paused", full_name: "Nils Berg", ...active, ...under("ceo"), status: "paused" },
    { id: "overdue", full_name: "Olu Adeyemi", ...active, ...under("ceo"), status: "created", employment_lifecycle_stage: null, provisional_start_date: "2020-01-01" },
  ],
];

type Endpoint = "identity" | "page 1" | "page 2";
type Reply = (status: number, body: unknown, headers?: Record<string, string>) => void;

/** Each fault answers a request itself and returns true, or leaves it to the normal reply. */
const faults = {
  none: () => false,
  // These recover by themselves, so the load should succeed.
  "error-then-rate-limit": (to: Endpoint, attempt: number, reply: Reply) => {
    if (attempt > 1 || to === "identity") return false;
    if (to === "page 1") reply(500, {});
    else reply(429, {}, { "x-ratelimit-reset": "900" });
    return true;
  },
  "dropped-then-cut-off": (to: Endpoint, attempt: number, _: Reply, response: ServerResponse) => {
    if (attempt > 1 || to === "identity") return false;
    if (to === "page 2") response.writeHead(200, { "content-type": "application/json", "content-length": "5000" }).write('{"data":[{"id":');
    setTimeout(() => response.destroy(), 50);
    return true;
  },
  // The identity call never answers, and the rate limit asks for a minute.
  "silent-and-long-limit": (to: Endpoint, attempt: number, reply: Reply) => {
    if (attempt > 1 || to === "page 2") return false;
    if (to === "page 1") reply(429, {}, { "x-ratelimit-reset": "60000" });
    return true;
  },
  // These never recover, so the load should fail.
  down: (_to: Endpoint, _: number, reply: Reply) => (reply(503, {}), true),
  "rejected-token": (_to: Endpoint, _: number, reply: Reply) => (reply(401, {}), true),
  "not-found": (_to: Endpoint, _: number, reply: Reply) => (reply(404, {}), true),
  "second-page-down": (to: Endpoint, _: number, reply: Reply) => to === "page 2" && (reply(500, {}), true),
  "repeating-pages": (to: Endpoint, _: number, reply: Reply) => to !== "identity" && (reply(200, { data: [], next_cursor: "same" }), true),
  "endless-pages": (to: Endpoint, _: number, reply: Reply) => to !== "identity" && (reply(200, { data: [], next_cursor: String(calls.length) }), true),
  "new-format": (to: Endpoint, _: number, reply: Reply) => to !== "identity" && (reply(200, { employees: [{ iban: "SECRET-IBAN" }] }), true),
};
export type Fault = keyof typeof faults;
export type Call = { to: Endpoint; at: number };

let fault: Fault = "none";
let calls: Call[] = [];

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const reply: Reply = (status, body, headers = {}) =>
    void response.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));

  if (url.pathname === "/mock") {
    const name = url.searchParams.get("fault");
    const next = (Object.keys(faults) as Fault[]).find((known) => known === name);
    if (name && !next) return reply(400, { error: "unknown fault" });
    if (next) [fault, calls] = [next, []];
    return reply(200, calls);
  }
  const identity = url.pathname === "/v1/identity/current";
  if (!identity && url.pathname !== "/v1/employments/bulk") return reply(404, {});

  const to = identity ? "identity" : url.searchParams.has("cursor") ? "page 2" : "page 1";
  calls.push({ to, at: Date.now() });
  if (faults[fault](to, calls.filter((call) => call.to === to).length, reply, response)) return;
  if (identity) return reply(200, { data: { company: { name: "Messy Test Company" } } });
  return reply(200, { data: pages[to === "page 1" ? 0 : 1], next_cursor: to === "page 1" ? "page-2" : null });
}).listen(3101);
