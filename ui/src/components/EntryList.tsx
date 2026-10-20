import { useMemo, useState } from "react";
import { searchEntries } from "../../../cli/src/core/search.ts";
import { asSearchable, uiData } from "../data.ts";
import { entryHref } from "../router.ts";
import { LanguageChips } from "./Badges.tsx";

export function EntryList() {
  const [query, setQuery] = useState("");
  const searchable = useMemo(() => asSearchable(uiData.entries), []);

  const visibleEntries = useMemo(() => {
    if (query.trim() === "") {
      return uiData.entries.map((uiEntry) => ({ uiEntry, matched: [] as string[] }));
    }
    return searchEntries(searchable, query).flatMap((result) => {
      const uiEntry = uiData.entries.find((candidate) => candidate.entry.id === result.id);
      return uiEntry === undefined ? [] : [{ uiEntry, matched: result.matched.slice(0, 3).map((match) => `${match.field}: ${match.text}`) }];
    });
  }, [query, searchable]);

  return (
    <section aria-labelledby="entries-heading">
      <h1 id="entries-heading" className="visually-hidden">Entries</h1>
      <label className="search">
        <span className="visually-hidden">Search entries</span>
        <input
          type="search"
          placeholder="Search by problem, alias or use case (same ranking as agua search)"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <p className="muted" role="status">
        {visibleEntries.length} of {uiData.entries.length} entries
      </p>
      {visibleEntries.length === 0 ? (
        <p className="empty">Nothing matches “{query}”. Try another phrasing.</p>
      ) : (
        <ul className="entry-list">
          {visibleEntries.map(({ uiEntry, matched }) => (
            <li key={uiEntry.entry.id} className="card">
              <h2 className="card-title">
                <a href={entryHref(uiEntry.entry.id)}>{uiEntry.entry.id}</a>
                <span className="version">v{uiEntry.entry.version}</span>
              </h2>
              <p>{uiEntry.entry.summary}</p>
              <p className="muted small">Use when: {uiEntry.entry.useWhen.join(" · ")}</p>
              {matched.length > 0 && <p className="muted small">Matched {matched.join(" · ")}</p>}
              <LanguageChips languages={Object.keys(uiEntry.entry.implementations)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
