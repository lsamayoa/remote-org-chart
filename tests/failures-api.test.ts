import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import snapshot from "@/data/snapshot.json";
import { loadOrg } from "@/lib/load-org";
import { fetchOrgData } from "@/lib/remote/client";

// Next.js owns the real cache. Here every call goes straight through to the API client.
const TOKEN = "test-token";
const identity = () => Response.json({ data: { company: { name: "Acme" } } });
const page = (ids: string[], next_cursor: string | null = null) => Response.json({ data: ids.map((id) => ({ id })), next_cursor });
const failure = (status: number, headers?: HeadersInit) => new Response("{}", { status, headers });

type Reply = (call: number, url: string) => Response | Promise<Response>;

/** Replaces the network. `calls` lists only requests for employees. */
function stub(bulk: Reply, company: Reply = identity) {
  const calls: { url: string; init: RequestInit }[] = [];
  let companyCalls = 0;
  const mock = vi.fn(async (url: string, init: RequestInit) => {
    if (url.includes("identity")) return company(++companyCalls, url);
    calls.push({ url, init });
    return bulk(calls.length, url);
  });
  vi.stubGlobal("fetch", mock);
  return { calls, mock };
}

/** Runs through every retry delay instantly and reports how long it would have taken. */
async function run<T>(work: () => Promise<T>) {
  const started = Date.now();
  let waited = 0;
  const outcome = work().then(
    (value) => ({ value, error: undefined }),
    (error: Error) => ({ value: undefined, error }),
  ).finally(() => (waited = Date.now() - started));
  await vi.runAllTimersAsync();
  return { ...(await outcome), waited };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("when Remote has a temporary problem", () => {
  it.each([500, 502, 503])("retries after a %i and recovers", async (status) => {
    const { calls } = stub((call) => (call === 1 ? failure(status) : page(["1"])));
    expect((await run(() => fetchOrgData(TOKEN))).value?.people).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it("retries after a dropped connection and recovers", async () => {
    stub((call) => (call === 1 ? Promise.reject(new TypeError("fetch failed")) : page(["1"])));
    expect((await run(() => fetchOrgData(TOKEN))).value?.people).toHaveLength(1);
  });

  it("retries a reply that is cut off halfway", async () => {
    stub((call) => (call === 1 ? new Response('{"data": [') : page(["1"])));
    expect((await run(() => fetchOrgData(TOKEN))).value?.people).toHaveLength(1);
  });

  it("retries the company request too", async () => {
    stub(() => page([]), (call) => (call === 1 ? failure(500) : identity()));
    expect((await run(() => fetchOrgData(TOKEN))).value?.company).toBe("Acme");
  });

  it("gives up after three attempts", async () => {
    const { calls } = stub(() => failure(503));
    expect((await run(() => fetchOrgData(TOKEN))).error).toMatchObject({ path: "/v1/employments/bulk", status: 503 });
    expect(calls).toHaveLength(3);
  });

  it("reports a timeout as no response", async () => {
    stub(() => Promise.reject(new DOMException("timed out", "TimeoutError")));
    expect((await run(() => fetchOrgData(TOKEN))).error).toMatchObject({ status: null });
  });
});

describe("when Remote limits the request rate", () => {
  const waitFor = async (reset?: string) => {
    stub((call) => (call === 1 ? failure(429, reset ? { "x-ratelimit-reset": reset } : {}) : page([])));
    return (await run(() => fetchOrgData(TOKEN))).waited;
  };

  it("waits as long as Remote asks", async () => expect(await waitFor("2500")).toBe(2500));
  it("never waits longer than ten seconds", async () => expect(await waitFor("3600000")).toBe(10_000));
  it.each([undefined, "soon"])("uses its own delay when the reset time is %s", async (reset) => {
    expect(await waitFor(reset)).toBe(600);
  });
});

describe("when a request cannot succeed", () => {
  it.each([400, 401, 403, 404])("does not retry a %i", async (status) => {
    const { calls } = stub(() => failure(status));
    expect((await run(() => fetchOrgData(TOKEN))).error).toMatchObject({ status });
    expect(calls).toHaveLength(1);
  });

  it.each([undefined, ""])("does not call Remote when the token is %j", async (token) => {
    vi.stubEnv("REMOTE_API_TOKEN", token);
    const { mock } = stub(() => page([]));
    expect((await run(() => fetchOrgData())).error?.message).toContain("REMOTE_API_TOKEN");
    expect(mock).not.toHaveBeenCalled();
  });
});

describe("when Remote sends something unexpected", () => {
  it.each([
    ["no list", { next_cursor: null }],
    ["an object instead of a list", { data: { employments: [] } }],
    ["a cursor of the wrong type", { data: [], next_cursor: 7 }],
    ["null", null],
  ])("rejects a page with %s", async (_, body) => {
    stub(() => Response.json(body));
    expect((await run(() => fetchOrgData(TOKEN))).error).toBeInstanceOf(Error);
  });

  it("rejects a reply without a company name", async () => {
    stub(() => page([]), () => Response.json({ data: {} }));
    expect((await run(() => fetchOrgData(TOKEN))).error).toBeInstanceOf(Error);
  });

  it("fails as a whole when a later page fails, instead of showing part of the company", async () => {
    stub((_, url) => (url.includes("cursor") ? failure(500) : page(["1"], "next")));
    const { value, error } = await run(() => fetchOrgData(TOKEN));
    expect(value).toBeUndefined();
    expect(error).toMatchObject({ status: 500 });
  });

  it("stops when the pages never end", async () => {
    const { calls } = stub((call) => page([], `cursor-${call}`));
    expect((await run(() => fetchOrgData(TOKEN))).error?.message).toContain("pagination");
    expect(calls.length).toBeLessThanOrEqual(201);
  });
});

it("keeps raw records out of the Next.js fetch cache", async () => {
  const { calls } = stub(() => page([]));
  await run(() => fetchOrgData(TOKEN));
  expect(calls[0].init.cache).toBe("no-store");
});

describe("loadOrg", () => {
  const load = () => {
    vi.stubEnv("REMOTE_API_TOKEN", TOKEN);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    return run(loadOrg).then(({ value }) => ({ ...value!, log }));
  };

  it("uses live data when Remote answers", async () => {
    stub(() => page(["1"]));
    expect(await load()).toMatchObject({ source: "live", data: { company: "Acme" } });
  });

  it.each<[string, Reply]>([
    ["is down", () => failure(503)],
    ["rejects the token", () => failure(401)],
    ["cannot be reached", () => Promise.reject(new TypeError("fetch failed"))],
    ["changes its response format", () => Response.json({ employees: [] })],
  ])("shows the saved copy when Remote %s", async (_, reply) => {
    stub(reply);
    const { source, data, log } = await load();
    expect(source).toBe("snapshot");
    expect(data).toEqual(snapshot);
    expect(log).toHaveBeenCalledOnce();
  });

  it("never shows the demo company when another address fails", async () => {
    vi.stubEnv("REMOTE_API_TOKEN", TOKEN);
    vi.stubEnv("REMOTE_API_URL", "https://customer.example.com");
    stub(() => failure(503));
    expect((await run(loadOrg)).error).toMatchObject({ status: 503 });
  });

  it("fails on a running site, so the last good page stays up instead of the saved copy", async () => {
    vi.stubEnv("REMOTE_API_TOKEN", TOKEN);
    vi.stubEnv("NODE_ENV", "production");
    stub(() => failure(503));
    expect((await run(loadOrg)).error).toMatchObject({ status: 503 });
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect((await run(loadOrg)).value?.source).toBe("snapshot");
  });

  it("logs neither the token nor anything Remote sent", async () => {
    const personal = { iban: "SECRET-IBAN" };
    for (const reply of [() => Response.json({ data: personal }), () => Response.json(personal, { status: 400 })]) {
      stub(reply);
      const { log } = await load();
      const logged = JSON.stringify(log.mock.calls);
      expect(logged).not.toContain("SECRET-IBAN");
      expect(logged).not.toContain(TOKEN);
      log.mockRestore();
    }
  });
});
