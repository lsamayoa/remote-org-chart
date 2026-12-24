import { OrgExplorer } from "@/components/OrgExplorer";
import { loadOrg } from "@/lib/load-org";
import { buildOrg } from "@/lib/org/build-org";

/** The page is rebuilt at most every five minutes, so visitors never call Remote directly. */
export const revalidate = 300;

export default async function Page() {
  const { data, source } = await loadOrg();
  return <OrgExplorer model={buildOrg(data)} skipped={data.skipped} fetchedAt={data.fetchedAt} source={source} />;
}
