import { getLocale, getTranslations } from "next-intl/server";
import { OrgExplorer } from "@/components/OrgExplorer";
import { loadOrg } from "@/lib/load-org";
import { buildOrg } from "@/lib/org/build-org";

/** The page is rebuilt at most every five minutes, so visitors never call Remote directly. */
export const revalidate = 300;
/** The API client never stores raw records, which would otherwise stop Next.js from caching the page. */
export const dynamic = "force-static";

export default async function Page() {
  const { data, source } = await loadOrg();
  const t = await getTranslations();
  const model = buildOrg(data, {
    locale: await getLocale(),
    needsAttention: t("chart.needsAttention"),
    missingName: t("missing.name"),
    missingManagerName: t("missing.managerName"),
  });
  return <OrgExplorer model={model} skipped={data.skipped} fetchedAt={data.fetchedAt} source={source} />;
}
