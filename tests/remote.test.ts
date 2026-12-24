import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOrgData } from "@/lib/remote/client";

describe("fetchOrgData", () => {
  afterEach(() => vi.unstubAllGlobals());

  const stub = (bulk: (url: string, call: number) => Response) => {
    let calls = 0;
    const mock = vi.fn(async (url: string) =>
      url.includes("identity") ? Response.json({ data: { company: { name: "Acme" } } }) : bulk(url, ++calls),
    );
    vi.stubGlobal("fetch", mock);
    return () => calls;
  };

  it("follows the cursor to the last page", async () => {
    stub((url) => url.includes("cursor=a%2Fb") ? Response.json({ data: [{ id: "2" }], next_cursor: null }) : Response.json({ data: [{ id: "1" }], next_cursor: "a/b" }));
    expect((await fetchOrgData("t")).people.map((p) => p.id)).toEqual(["1", "2"]);
  });

  it("waits out a rate limit, then retries", async () => {
    const calls = stub((_, call) => call === 1
      ? new Response("{}", { status: 429, headers: { "x-ratelimit-reset": "5" } })
      : Response.json({ data: [], next_cursor: null }));
    await fetchOrgData("t");
    expect(calls()).toBe(2);
  });

  it("does not retry a rejected token", async () => {
    const calls = stub(() => new Response("{}", { status: 401 }));
    await expect(fetchOrgData("t")).rejects.toMatchObject({ status: 401 });
    expect(calls()).toBe(1);
  });

  it("refuses a cursor that repeats instead of showing a partial chart", async () => {
    stub(() => Response.json({ data: [], next_cursor: "same" }));
    await expect(fetchOrgData("t")).rejects.toThrow("pagination");
  });
});
