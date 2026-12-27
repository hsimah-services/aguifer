export const outputLevels = ["log", "info", "debug", "warn", "error"] as const;
export type OutputLevel = (typeof outputLevels)[number];

export type SandboxMessage = { kind: "output"; level: OutputLevel; text: string } | { kind: "finished" } | { kind: "failed" } | { kind: "timedOut" };

export const timeLimitMilliseconds = 3000;

/** JSON that is safe inside an inline script: without `<`, no value can close the script element or open a comment. */
function toInlineScriptJson(value: unknown): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

/**
 * The sandboxed page. It runs the code in a Worker, so its own thread stays free to stop an infinite loop. After the
 * example settles, the Worker lives on until the time limit so that timers can still log.
 */
export function renderSandboxDocument(workerSource: string, runToken: string): string {
  return `<!doctype html><meta charset="utf-8"><title>Playground sandbox</title><script>
const runToken = ${toInlineScriptJson(runToken)};
const workerSource = ${toInlineScriptJson(workerSource)};
let hasSettled = false;
function report(message) {
  if (message?.kind === "finished" || message?.kind === "failed") hasSettled = true;
  parent.postMessage({ runToken, message }, "*");
}
const worker = new Worker(URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" })));
setTimeout(() => {
  worker.terminate();
  if (!hasSettled) report({ kind: "timedOut" });
}, ${timeLimitMilliseconds});
worker.onmessage = (event) => report(event.data);
worker.onerror = (event) => {
  event.preventDefault();
  report({ kind: "output", level: "error", text: event.message || "The code could not be run." });
  report({ kind: "failed" });
};
</script>`;
}

function isSandboxMessage(value: unknown): value is SandboxMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { kind, level, text } = value as Record<string, unknown>;
  if (kind === "output") {
    return typeof text === "string" && (outputLevels as readonly unknown[]).includes(level);
  }
  return kind === "finished" || kind === "failed" || kind === "timedOut";
}

/** `crypto.randomUUID` is missing on plain-http hosts, where a self-hosted Artechive may well live. */
function createRunToken(): string {
  return crypto.getRandomValues(new Uint32Array(4)).join("-");
}

/** Runs a Worker script in a fresh sandboxed iframe. The returned function stops it and removes the iframe. */
export function runInSandbox(workerSource: string, onMessage: (message: SandboxMessage) => void): () => void {
  const runToken = createRunToken();
  const iframe = document.createElement("iframe");
  // Never add allow-same-origin: the code would get this page's origin, and with it Artechive's.
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.title = "Playground sandbox";
  iframe.hidden = true;
  iframe.srcdoc = renderSandboxDocument(workerSource, runToken);

  function onWindowMessage(event: MessageEvent) {
    const isFromThisRun = event.source !== null && event.source === iframe.contentWindow && event.data?.runToken === runToken;
    if (isFromThisRun && isSandboxMessage(event.data.message)) {
      onMessage(event.data.message);
    }
  }

  window.addEventListener("message", onWindowMessage);
  document.body.append(iframe);
  return () => {
    window.removeEventListener("message", onWindowMessage);
    iframe.remove();
  };
}
