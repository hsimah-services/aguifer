import { EntryList } from "./components/EntryList.tsx";
import { EntryPage } from "./components/EntryPage.tsx";
import { findEntry } from "./data.ts";
import { useRoute } from "./router.ts";

export function App({ logoUrl, libraryUrl }: { logoUrl: string; libraryUrl?: string }) {
  const route = useRoute();
  const uiEntry = route.kind === "entry" ? findEntry(route.entryId) : undefined;

  return (
    <>
      <header className="site-header">
        <a href="#/" className="brand">
          <img src={logoUrl} alt="" width="36" height="36" />
          <span className="brand-name">aguifer</span>
        </a>
        <span className="tagline">Solved snippets, drawn from a deep well. CLI: <code>agua</code></span>
        {libraryUrl !== undefined && <a href={libraryUrl} className="library-link">Library</a>}
      </header>
      <main className="page">
        {route.kind === "home" ? (
          <EntryList />
        ) : uiEntry === undefined ? (
          <>
            <p className="breadcrumb"><a href="#/">All entries</a></p>
            <h1>No entry “{route.entryId}”</h1>
            <p className="muted">It may have been renamed. Search the list from the home page.</p>
          </>
        ) : (
          <EntryPage key={uiEntry.entry.id} uiEntry={uiEntry} requestedTab={route.tab} />
        )}
      </main>
    </>
  );
}
