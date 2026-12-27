import { lazy, Suspense, useMemo, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isNativeImplementation, type SupportedLanguage } from "../../../cli/src/schema/entry.ts";
import type { UiEntry } from "../../../cli/src/core/ui-data.ts";
import { findPlaygroundSnippet } from "../playground/example.ts";
import { entryHref } from "../router.ts";
import { PortBadge } from "./Badges.tsx";
import { CodeBlock } from "./CodeBlock.tsx";
import { CopyButton } from "./CopyButton.tsx";
import { DemoPanel } from "./DemoPanel.tsx";
import { SpecPanel } from "./SpecPanel.tsx";
import { Tabs, type TabDefinition } from "./Tabs.tsx";

const PlaygroundPanel = lazy(() => import("./PlaygroundPanel.tsx"));

type TabId = "overview" | "code" | "spec" | "playground" | "demo" | "history";

const codeLanguageByImplementationLanguage = (language: string, file: string): string => (file.endsWith(".tsx") ? "tsx" : language);

export function EntryPage({ uiEntry, requestedTab }: { uiEntry: UiEntry; requestedTab: string | undefined }) {
  const { entry } = uiEntry;
  const playgroundSnippet = useMemo(() => findPlaygroundSnippet(uiEntry), [uiEntry]);

  const tabs = useMemo<TabDefinition<TabId>[]>(
    () => [
      { id: "overview", label: "Overview" },
      { id: "code", label: "Code" },
      { id: "spec", label: uiEntry.vectors === undefined ? "Tests" : "Spec" },
      ...(playgroundSnippet === undefined ? [] : [{ id: "playground" as const, label: "Playground" }]),
      ...(uiEntry.demoPath === undefined ? [] : [{ id: "demo" as const, label: "Demo" }]),
      { id: "history", label: "Changelog" },
    ],
    [uiEntry, playgroundSnippet],
  );
  const activeTab = tabs.find((tab) => tab.id === requestedTab)?.id ?? "overview";

  return (
    <article>
      <p className="breadcrumb"><a href="#/">All entries</a></p>
      <h1 className="entry-title">
        {entry.id} <span className="version">v{entry.version}</span>
      </h1>
      <p className="lede">{entry.summary}</p>

      <Tabs label="Entry sections" tabs={tabs} activeTab={activeTab} onChange={(tabId) => { window.location.hash = entryHref(entry.id, tabId); }} />

      <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`} className="panel">
        {activeTab === "overview" && <Overview uiEntry={uiEntry} />}
        {activeTab === "code" && <CodePanel uiEntry={uiEntry} />}
        {activeTab === "spec" && <SpecPanel uiEntry={uiEntry} />}
        {activeTab === "playground" && playgroundSnippet !== undefined && (
          <Suspense fallback={<p className="muted">Loading playground…</p>}>
            <PlaygroundPanel entryId={entry.id} snippet={playgroundSnippet} />
          </Suspense>
        )}
        {activeTab === "demo" && uiEntry.demoPath !== undefined && <DemoPanel demoPath={uiEntry.demoPath} />}
        {activeTab === "history" && <Changelog uiEntry={uiEntry} />}
      </div>
    </article>
  );
}

function Overview({ uiEntry }: { uiEntry: UiEntry }) {
  const { entry } = uiEntry;
  const requirements = Object.entries(entry.requires);
  return (
    <div className="overview">
      <dl className="facts">
        <dt>Use when</dt>
        <dd><ul>{entry.useWhen.map((item) => <li key={item}>{item}</li>)}</ul></dd>
        {entry.notFor.length > 0 && (
          <>
            <dt>Not for</dt>
            <dd><ul>{entry.notFor.map((item) => <li key={item}>{item}</li>)}</ul></dd>
          </>
        )}
        {entry.aliases.length > 0 && (
          <>
            <dt>Also known as</dt>
            <dd>{entry.aliases.join(", ")}</dd>
          </>
        )}
        {requirements.length > 0 && (
          <>
            <dt>Requires</dt>
            <dd>{requirements.map(([name, range]) => `${name} ${range}`).join(", ")}</dd>
          </>
        )}
        {entry.performance !== undefined && (
          <>
            <dt>Performance claims</dt>
            <dd>{entry.performance.join("; ")} (benchmarked)</dd>
          </>
        )}
      </dl>

      <div className="prose">
        <Markdown remarkPlugins={[remarkGfm]}>{uiEntry.readmeBody}</Markdown>
      </div>

      <h2>Languages</h2>
      {entry.portable === false ? (
        <p className="muted">Not portable: this concept belongs to one language.</p>
      ) : null}
      <table className="table">
        <thead>
          <tr><th scope="col">Language</th><th scope="col">Implementation</th><th scope="col">Contract</th><th scope="col">Status</th></tr>
        </thead>
        <tbody>
          {(Object.entries(entry.implementations) as [SupportedLanguage, (typeof entry.implementations)[SupportedLanguage] & object][]).map(([language, implementation]) => {
            const port = uiEntry.ports.find((candidate) => candidate.language === language);
            return (
              <tr key={language}>
                <th scope="row">{language}</th>
                <td>{isNativeImplementation(implementation) ? "native" : `v${implementation.version}`}</td>
                <td>{isNativeImplementation(implementation) ? "—" : `conforms to v${implementation.conformsTo}`}</td>
                <td>{port === undefined ? <span className="muted">n/a</span> : <PortBadge status={port.status} />}</td>
              </tr>
            );
          })}
          {uiEntry.ports.filter((port) => port.status === "missing").map((port) => (
            <tr key={port.language}>
              <th scope="row">{port.language}</th>
              <td colSpan={2} className="muted">not ported yet</td>
              <td><PortBadge status="missing" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CodePanel({ uiEntry }: { uiEntry: UiEntry }) {
  const { entry } = uiEntry;
  const languages = Object.keys(entry.implementations) as SupportedLanguage[];
  const [language, setLanguage] = useState<SupportedLanguage>(languages[0] as SupportedLanguage);
  const [showTests, setShowTests] = useState(false);

  const implementation = entry.implementations[language];
  const sources = uiEntry.sources[language];

  return (
    <div>
      <Tabs label="Language" tabs={languages.map((id) => ({ id, label: id }))} activeTab={language} onChange={setLanguage} />
      <div role="tabpanel" id={`panel-${language}`} aria-labelledby={`tab-${language}`} className="panel">
        {implementation === undefined ? null : isNativeImplementation(implementation) ? (
          <p><strong>Native equivalent.</strong> {implementation.native}</p>
        ) : (
          <>
            <p className="muted small">
              {entry.id} {language}@{implementation.version}, conforms to contract v{implementation.conformsTo}.
              <label className="inline-toggle">
                <input type="checkbox" checked={showTests} onChange={(event) => setShowTests(event.target.checked)} /> Show the idiomatic test instead
              </label>
            </p>
            {sources !== undefined && (
              <CodeBlock
                code={showTests ? sources.testSource : sources.source}
                language={codeLanguageByImplementationLanguage(language, showTests ? implementation.test : implementation.file)}
                caption={showTests ? implementation.test : implementation.file}
              />
            )}
            <p className="command">
              <code>agua add {entry.id} --lang {language} --to &lt;path&gt;</code>
              <CopyButton text={`agua add ${entry.id} --lang ${language} --to `} label="Copy command" />
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Changelog({ uiEntry }: { uiEntry: UiEntry }) {
  const versions = Object.entries(uiEntry.entry.changelog).sort(([left], [right]) => right.localeCompare(left, undefined, { numeric: true }));
  return (
    <dl className="facts">
      {versions.map(([version, note]) => (
        <div key={version} className="fact-row">
          <dt>v{version}</dt>
          <dd>{note}</dd>
        </div>
      ))}
    </dl>
  );
}
