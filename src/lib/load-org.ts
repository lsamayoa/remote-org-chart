import "server-only";
import snapshot from "@/data/snapshot.json";
import type { OrgData } from "./org/types";
import { fetchOrgData, SANDBOX } from "./remote/client";

/**
 * Nothing is cached here, because the page is (see `revalidate` in page.tsx). A second cache would
 * hand the page old data to rebuild with.
 */
export async function loadOrg(): Promise<{ data: OrgData; source: "live" | "snapshot" }> {
  try {
    return { data: await fetchOrgData(), source: "live" };
  } catch (error) {
    // On a running site, failing makes Next.js keep the last good page, which beats the saved copy.
    const running = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
    // The saved copy is the demo company, so it must never stand in for a customer's real data.
    const demo = (process.env.REMOTE_API_URL ?? SANDBOX) === SANDBOX;
    if (running || !demo) throw error;
    console.error("Using the saved org snapshot:", error instanceof Error ? error.message : "unknown error");
    return { data: snapshot as OrgData, source: "snapshot" };
  }
}
