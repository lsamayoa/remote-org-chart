"use client";

import { useTranslations } from "next-intl";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t("error.title")}</h1>
      <p className="text-muted">{t("error.help")}</p>
      <button onClick={reset} className="rounded-md bg-accent px-4 py-2 font-medium text-white">
        {t("error.retry")}
      </button>
    </main>
  );
}
