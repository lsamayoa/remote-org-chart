import "server-only";
import { unstable_cache } from "next/cache";
import snapshot from "@/data/snapshot.json";
import type { OrgData } from "./org/types";
import { fetchOrgData } from "./remote/client";

/**
 * Caches the reduced data only. If a refresh fails, Next.js keeps serving the last good value.
 * The cache outlives a deployment, so change the key whenever the shape of OrgData changes.
 * The API address is part of the key, so test data never mixes with real data.
 */
const cachedOrgData = unstable_cache(() => fetchOrgData(), ["org-data-v3", process.env.REMOTE_API_URL ?? ""], { revalidate: 300 });

export async function loadOrg(): Promise<{ data: OrgData; source: "live" | "snapshot" }> {
  try {
    return { data: await cachedOrgData(), source: "live" };
  } catch (error) {
    console.error("Using the saved org snapshot:", error instanceof Error ? error.message : "unknown error");
    return { data: snapshot as OrgData, source: "snapshot" };
  }
}
