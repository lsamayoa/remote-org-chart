"use client";

import { useState } from "react";
import { searchPeople } from "@/lib/org/search";
import type { OrgModel } from "@/lib/org/types";

const MAX_RESULTS = 8;

export function Search({ model, onSelect }: { model: OrgModel; onSelect: (id: string) => void }) {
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
        aria-label="Search by name or title"
        placeholder="Search by name or title"
        className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm"
      />
      {query.trim() && (
        <div className="absolute inset-x-0 top-11 z-20 rounded-md border border-line bg-white p-1 shadow-lg">
          {results.slice(0, MAX_RESULTS).map((node) => (
            <button key={node.id} type="button" onClick={() => choose(node.id)} className="block w-full rounded px-2 py-1.5 text-left hover:bg-accent-soft">
              <span className="block text-sm font-medium">{node.label}</span>
              <span className="block text-xs text-muted">{node.person?.title ?? "No job title"}</span>
            </button>
          ))}
          <p role="status" className="px-2 py-1.5 text-xs text-muted">
            {results.length === 0 ? "No one matches that name or title."
              : results.length > MAX_RESULTS ? `Showing ${MAX_RESULTS} of ${results.length}. Keep typing to narrow it down.`
              : `${results.length} found`}
          </p>
        </div>
      )}
    </form>
  );
}
