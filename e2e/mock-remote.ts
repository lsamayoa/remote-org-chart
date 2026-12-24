/**
 * A stand-in for Remote's API, used only by the browser tests. It serves a small company with
 * every kind of bad data, and its first replies fail so the app has to recover while building.
 */
import { createServer } from "node:http";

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
  ],
];

const attempts = new Map<string, number>();

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const reply = (status: number, body: unknown, headers = {}) =>
    response.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));

  if (url.pathname === "/health") return reply(200, {});
  if (url.pathname.endsWith("/v1/identity/current")) return reply(200, { data: { company: { name: "Messy Test Company" } } });
  if (!url.pathname.endsWith("/v1/employments/bulk")) return reply(404, {});

  const attempt = (attempts.get(url.href) ?? 0) + 1;
  attempts.set(url.href, attempt);
  const second = url.searchParams.has("cursor");
  if (attempt === 1) return second ? reply(429, {}, { "x-ratelimit-reset": "50" }) : reply(500, {});
  return reply(200, { data: pages[second ? 1 : 0], next_cursor: second ? null : "page-2" });
}).listen(3101);
