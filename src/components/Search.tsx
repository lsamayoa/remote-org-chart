"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { searchPeople } from "@/lib/org/search";
import type { OrgModel } from "@/lib/org/types";

const MAX_RESULTS = 8;

export function Search({ model, onSelect }: { model: OrgModel; onSelect: (id: string) => void }) {
  const t = useTranslations();
  const [query, setQuery] = useState("");
  const results = searchPeople(model, query);

  const choose = (id: string) => {
    setQuery("");
    onSelect(id);
  };

  return (
    <form
      role="search"
      className="relative w-full sm:w-64"
      onSubmit={(event) => {
        event.preventDefault();
        if (results[0]) choose(results[0].id);
      }}
      onKeyDown={(event) => event.key === "Escape" && setQuery("")}
    >
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label={t("search.label")}
        placeholder={t("search.label")}
        className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
      />
      {query.trim() && (
        <div className="absolute inset-x-0 top-11 z-20 rounded-md border border-line bg-white p-1 shadow-lg">
          {results.slice(0, MAX_RESULTS).map((node) => (
            <button key={node.id} type="button" onClick={() => choose(node.id)} className="block w-full rounded px-2 py-1.5 text-start hover:bg-accent-soft">
              <span className="block text-sm font-medium">{node.label}</span>
              <span className="block text-xs text-muted">{node.person?.title ?? t("missing.title")}</span>
            </button>
          ))}
          <p role="status" className="px-2 py-1.5 text-xs text-muted">
            {results.length === 0 ? t("search.none")
              : results.length > MAX_RESULTS ? t("search.tooMany", { shown: MAX_RESULTS, count: results.length })
              : t("search.found", { count: results.length })}
          </p>
        </div>
      )}
    </form>
  );
}
