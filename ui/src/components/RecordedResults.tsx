import { useEffect, useState } from "react";
import type { ImplementationTestResult, TestCaseStatus } from "../../../cli/src/schema/test-results.ts";
import { loadRecordedTestRun, type RecordedTestRun } from "../testResults.ts";

const statusPresentation: Record<TestCaseStatus, { label: string; className: string }> = {
  passed: { label: "pass", className: "status-pass" },
  failed: { label: "FAIL", className: "status-fail" },
  skipped: { label: "skipped", className: "status-skipped" },
};

export function RecordedResults({ entryId }: { entryId: string }) {
  const [recordedRun, setRecordedRun] = useState<RecordedTestRun | undefined>();

  useEffect(() => {
    let isCurrent = true;
    void loadRecordedTestRun().then((loadedRun) => isCurrent && setRecordedRun(loadedRun));
    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <section aria-labelledby="recorded-results-heading">
      <h2 id="recorded-results-heading">Recorded test run</h2>
      <RecordedRunBody entryId={entryId} recordedRun={recordedRun} />
    </section>
  );
}

function RecordedRunBody({ entryId, recordedRun }: { entryId: string; recordedRun: RecordedTestRun | undefined }) {
  if (recordedRun === undefined) {
    return <p className="muted">Loading…</p>;
  }
  if (recordedRun.kind === "unreadable") {
    return <p className="case-detail">The recorded test run could not be read: {recordedRun.reason}.</p>;
  }
  const entryResults = recordedRun.kind === "recorded" ? recordedRun.testResults.results.filter((result) => result.entryId === entryId) : [];
  if (recordedRun.kind === "missing" || entryResults.length === 0) {
    return <p className="muted">No recorded test run</p>;
  }
  const { commit, generatedAt } = recordedRun.testResults;
  return (
    <>
      <p className="muted small">
        Recorded at commit <code title={commit}>{commit.slice(0, 7)}</code> on <time dateTime={generatedAt}>{new Date(generatedAt).toLocaleString()}</time>.
      </p>
      {entryResults.map((result) => (
        <LanguageResult key={result.language} result={result} />
      ))}
    </>
  );
}

function LanguageResult({ result }: { result: ImplementationTestResult }) {
  return (
    <details className="case">
      <summary>
        <span className={result.status === "passed" ? "badge badge-current" : "badge badge-fail"}>{result.status}</span>
        <span className="case-name">
          {result.language} v{result.implementationVersion}: {result.passed} passed, {result.failed} failed, {result.skipped} skipped
        </span>
      </summary>
      <ol className="recorded-cases">
        {result.cases.map((testCase, index) => (
          <li key={index}>
            <span className={`status ${statusPresentation[testCase.status].className}`}>{statusPresentation[testCase.status].label}</span> {testCase.name}
          </li>
        ))}
      </ol>
    </details>
  );
}
