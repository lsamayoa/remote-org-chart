import "server-only";
import { z } from "zod";
import type { OrgData } from "../org/types";
import { projectEmployments } from "./project";

export const SANDBOX = "https://gateway.remote-sandbox.com";
const MAX_PAGES = 200;
const MAX_ATTEMPTS = 3;
const MAX_WAIT_MS = 10_000;

const identitySchema = z.object({ data: z.object({ company: z.object({ name: z.string() }) }) });
const pageSchema = z.object({ data: z.array(z.unknown()), next_cursor: z.string().nullish() });

/** Carries the status and path only. Response bodies may hold personal data, so they are never logged. */
export class RemoteApiError extends Error {
  constructor(readonly path: string, readonly status: number | null, options?: ErrorOptions) {
    super(`Remote API ${path} failed (${status ?? "no response"})`, options);
    this.name = "RemoteApiError";
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET with a timeout. Retries rate limits, server errors and network failures, but not other 4xx errors. */
async function get(path: string, token: string, query = ""): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    let response: Response | null = null;
    let cause: unknown;
    try {
      response = await fetch(`${process.env.REMOTE_API_URL ?? SANDBOX}${path}${query}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        // Raw records contain bank and address data, so they must not reach the Next.js fetch cache.
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) return await response.json();
    } catch (error) {
      cause = error;
    }

    const status = response?.status ?? null;
    const retryable = status === null || status === 429 || status >= 500 || cause !== undefined;
    if (!retryable || attempt === MAX_ATTEMPTS) throw new RemoteApiError(path, status, { cause });

    // Remote sends the time until the rate limit resets in milliseconds.
    const reset = status === 429 ? Number(response?.headers.get("x-ratelimit-reset")) : 0;
    await sleep(Math.min(reset || 300 * 2 ** attempt, MAX_WAIT_MS));
  }
}

async function fetchAllEmployments(token: string): Promise<unknown[]> {
  const records: unknown[] = [];
  const seen = new Set<string>();
  let cursor: string | null | undefined;

  do {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    const page = pageSchema.parse(await get("/v1/employments/bulk", token, query));
    records.push(...page.data);
    cursor = page.next_cursor;
    // A partial chart would look complete, so a cursor that never ends is an error.
    if (cursor && (seen.has(cursor) || seen.size >= MAX_PAGES)) throw new Error("Remote API pagination did not finish");
    if (cursor) seen.add(cursor);
  } while (cursor);
  return records;
}

export async function fetchOrgData(token = process.env.REMOTE_API_TOKEN): Promise<OrgData> {
  if (!token) throw new Error("REMOTE_API_TOKEN is not set");
  const [identity, raw] = await Promise.all([get("/v1/identity/current", token), fetchAllEmployments(token)]);
  return {
    company: identitySchema.parse(identity).data.company.name,
    ...projectEmployments(raw),
    fetchedAt: new Date().toISOString(),
  };
}
