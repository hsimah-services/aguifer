import { useEffect, useRef, useState } from "react";
import { buildWorkerSource } from "../playground/compile.ts";
import type { PlaygroundSnippet } from "../playground/example.ts";
import { runInSandbox, timeLimitMilliseconds, type OutputLevel, type SandboxMessage } from "../playground/sandbox.ts";
import { readSavedCode, writeSavedCode } from "../playground/savedCode.ts";
import { CodeBlock } from "./CodeBlock.tsx";

type RunStatus = "idle" | "running" | "finished" | "failed" | "timedOut";
type OutputLine = { level: OutputLevel; text: string };

const statusPresentation: Record<RunStatus, { label: string; className: string }> = {
  idle: { label: "Not run yet", className: "muted" },
  running: { label: "Running…", className: "muted" },
  finished: { label: "Finished", className: "badge badge-current" },
  failed: { label: "Stopped with an error", className: "badge badge-fail" },
  timedOut: { label: `Timed out after ${timeLimitMilliseconds / 1000} seconds`, className: "badge badge-fail" },
};

/** Loaded lazily by EntryPage, because it brings in the Sucrase compiler. */
export default function PlaygroundPanel({ entryId, snippet }: { entryId: string; snippet: PlaygroundSnippet }) {
  const [code, setCode] = useState(() => readSavedCode(entryId) ?? snippet.exampleCode);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [outputLines, setOutputLines] = useState<OutputLine[]>([]);
  const stopCurrentRun = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => stopCurrentRun.current?.(), []);

  function clearRun() {
    stopCurrentRun.current?.();
    stopCurrentRun.current = undefined;
    setOutputLines([]);
  }

  function onSandboxMessage(message: SandboxMessage) {
    if (message.kind === "output") {
      setOutputLines((lines) => [...lines, { level: message.level, text: message.text }]);
    } else {
      setStatus(message.kind);
    }
  }

  function run() {
    clearRun();
    let workerSource: string;
    try {
      workerSource = buildWorkerSource(snippet, code);
    } catch (error) {
      setOutputLines([{ level: "error", text: error instanceof Error ? error.message : String(error) }]);
      setStatus("failed");
      return;
    }
    setStatus("running");
    stopCurrentRun.current = runInSandbox(workerSource, onSandboxMessage);
  }

  function edit(nextCode: string) {
    setCode(nextCode);
    writeSavedCode(entryId, nextCode === snippet.exampleCode ? undefined : nextCode);
  }

  function reset() {
    clearRun();
    setStatus("idle");
    edit(snippet.exampleCode);
  }

  return (
    <div>
      <label htmlFor="playground-code">Your code</label>
      <textarea
        id="playground-code"
        className="playground-editor"
        value={code}
        onChange={(event) => edit(event.target.value)}
        rows={Math.min(Math.max(code.split("\n").length + 1, 10), 30)}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        wrap="off"
        aria-describedby="playground-note"
      />
      <p id="playground-note" className="muted small">Types are removed, not checked, so type errors are not reported here. Edits are saved in this browser.</p>

      <div className="spec-summary">
        <button type="button" className="button" onClick={run}>Run</button>
        <button type="button" className="button" onClick={reset}>Reset</button>
        <span role="status" className={statusPresentation[status].className}>{statusPresentation[status].label}</span>
      </div>

      <h2>Output</h2>
      <div className="playground-output" role="log" aria-label="Output" tabIndex={0}>
        {outputLines.length === 0 ? (
          <span className="muted">{status === "idle" ? "Press Run to see output." : "No output."}</span>
        ) : (
          outputLines.map((line, index) => <pre key={index} className={`output-line output-${line.level}`}>{line.text}</pre>)
        )}
      </div>

      <h2>Snippet</h2>
      <p className="muted small">The library's version, read-only. Your code imports it from <code>{snippet.moduleSpecifier}</code>.</p>
      <CodeBlock code={snippet.source} language="typescript" caption={snippet.file} />
    </div>
  );
}
