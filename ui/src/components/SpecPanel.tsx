import { useCallback, useEffect, useMemo, useState } from "react";
import type { UiEntry } from "../../../cli/src/core/ui-data.ts";
import { findTypescriptImplementation } from "../implementation.ts";
import { runVectorCases, type CaseOutcome } from "../spec.ts";
import { RecordedResults } from "./RecordedResults.tsx";

// Lazy: each implementation is only fetched when its spec is opened. Tests and demos are excluded.
const implementationModules = import.meta.glob<Record<string, unknown>>(["../../../entries/*/*/typescript/*.ts", "!../../../entries/**/*.test.ts"]);

const statusLabels: Record<CaseOutcome["status"], string> = { pass: "pass", fail: "FAIL", error: "ERROR", skipped: "skipped" };

export function SpecPanel({ uiEntry }: { uiEntry: UiEntry }) {
  const { entry, vectors } = uiEntry;
  const typescript = useMemo(() => findTypescriptImplementation(entry), [entry]);
  const [outcomes, setOutcomes] = useState<CaseOutcome[] | undefined>();
  const [loadError, setLoadError] = useState<string | undefined>();

  const run = useCallback(async () => {
    setLoadError(undefined);
    if (vectors === undefined || entry.parameters === undefined || typescript === undefined) {
      return;
    }
    const loadModule = implementationModules[`../../../entries/${entry.id}/${typescript.file}`];
    if (loadModule === undefined) {
      setLoadError(`No browser module found for ${typescript.file}.`);
      return;
    }
    try {
      const module = await loadModule();
      const { entrypoint } = typescript;
      const callable = module[entrypoint];
      if (typeof callable !== "function") {
        setLoadError(`${typescript.file} does not export a function named ${entrypoint}.`);
        return;
      }
      setOutcomes(runVectorCases(callable as (...args: unknown[]) => unknown, entry.parameters, vectors.cases, "typescript"));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  }, [entry, vectors, typescript]);

  useEffect(() => {
    void run();
  }, [run]);

  if (vectors === undefined) {
    return (
      <div>
        <RecordedResults entryId={entry.id} />
        <p className="empty">This entry has no shared vectors. Its behaviour is covered by idiomatic tests only (see the Code tab).</p>
      </div>
    );
  }

  const passed = outcomes?.filter((outcome) => outcome.status === "pass").length ?? 0;
  const failed = outcomes?.filter((outcome) => outcome.status === "fail" || outcome.status === "error").length ?? 0;

  return (
    <div>
      <RecordedResults entryId={entry.id} />

      <h2>Shared vectors, live</h2>
      <p>
        Shared vectors for contract <strong>v{vectors.version}</strong>. Call order: <code>{entry.parameters?.join(", ")}</code>.
        Every language's tests load the same file.
      </p>
      <div className="spec-summary" role="status">
        {loadError !== undefined ? (
          <span className="badge badge-stale">{loadError}</span>
        ) : outcomes === undefined ? (
          <span className="muted">Running…</span>
        ) : (
          <span className={failed === 0 ? "badge badge-current" : "badge badge-fail"}>
            {passed} of {outcomes.length} passed in your browser (TypeScript, real source)
          </span>
        )}
        <button type="button" className="button button-small" onClick={() => void run()}>Run again</button>
      </div>
      <p className="muted small">
        {Object.keys(entry.implementations).filter((language) => language !== "typescript").map((language) => `${language}: runs in CI (agua test ${entry.id} --lang ${language})`).join(" · ")}
      </p>

      <ol className="cases">
        {vectors.cases.map((vectorCase, index) => {
          const outcome = outcomes?.[index];
          return (
            <li key={vectorCase.name} className="case">
              <details>
                <summary>
                  <span className={`status status-${outcome?.status ?? "pending"}`}>{outcome === undefined ? "…" : statusLabels[outcome.status]}</span>
                  <span className="case-name">{vectorCase.name}</span>
                  {vectorCase.tags.map((tag) => (
                    <span key={tag} className="chip">{tag}</span>
                  ))}
                </summary>
                {outcome?.detail !== undefined && <p className="case-detail">{outcome.detail}</p>}
                <pre className="code-plain"><code>{JSON.stringify({ input: vectorCase.input, expected: vectorCase.expected ?? undefined, expectedError: vectorCase.expectedError }, null, 2)}</code></pre>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
